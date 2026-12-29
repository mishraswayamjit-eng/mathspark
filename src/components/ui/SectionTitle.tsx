import type { ReactNode } from 'react';
import Link from 'next/link';
import Icon from './Icon';

// A heading above a group of cards or rows (home.html `.sec-h`): the title in
// the display face, and at the end either a "See all" link or a short aside.
//
//   <SectionTitle>Your topics</SectionTitle>
//   <SectionTitle link={{ label: 'See all', href: '/learn' }}>Your topics</SectionTitle>
//   <SectionTitle aside="about 20 minutes">Today's plan</SectionTitle>
//   <SectionTitle as="h3" size="title">This week</SectionTitle>     inside a card

export interface SectionTitleProps {
  children: ReactNode;
  link?: { label: string; href: string };
  /** A short note at the end instead of a link (a time, a count). Muted. */
  aside?: ReactNode;
  /** Heading level. Default h2. */
  as?: 'h2' | 'h3';
  /** `heading` (22, default) above a group; `title` (18) inside a card. */
  size?: 'heading' | 'title';
}

export default function SectionTitle({ children, link, aside, as = 'h2', size = 'heading' }: SectionTitleProps) {
  const H = as;
  return (
    <div className="flex items-center justify-between gap-3">
      <H className={`font-display text-ink ${size === 'title' ? 'text-title' : 'text-heading'}`}>{children}</H>
      {link ? (
        <Link
          href={link.href}
          className="text-label font-extrabold text-action min-h-[48px] inline-flex items-center gap-1 shrink-0 hover:underline underline-offset-4"
        >
          {link.label}
          <Icon name="arrow-right" size={18} />
        </Link>
      ) : aside ? (
        <span className="text-label text-ink-muted shrink-0">{aside}</span>
      ) : null}
    </div>
  );
}
