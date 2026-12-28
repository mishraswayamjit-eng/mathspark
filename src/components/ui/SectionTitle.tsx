import type { ReactNode } from 'react';
import Link from 'next/link';

// A heading above a group of cards or rows, with an optional "See all" link at the end.

export interface SectionTitleProps {
  children: ReactNode;
  link?: { label: string; href: string };
}

export default function SectionTitle({ children, link }: SectionTitleProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-heading text-ink">{children}</h2>
      {link ? (
        <Link href={link.href} className="text-label font-extrabold text-action min-h-[48px] flex items-center shrink-0">
          {link.label} <span aria-hidden="true">&nbsp;→</span>
        </Link>
      ) : null}
    </div>
  );
}
