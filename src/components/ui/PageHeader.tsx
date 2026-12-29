import type { ReactNode } from 'react';
import Link from 'next/link';
import AvatarLink from '@/components/shell/AvatarLink';

// The one page header. Every screen uses this so height, layering, back arrow and
// title size never drift. No hooks, so server and client pages can both render it.
// Responsive by CSS alone; the props are the same at every size:
//
//   Phone (under `tab`, 700px): the ink bar, sticky, 64px tall, title in the
//     display face, white back arrow.
//   Tablet and laptop (from `tab`): a title block on the paper, no ink bar (the
//     rail carries the ink). Back arrow as a white card button, title in the
//     display face at display size, subtitle under it, then the `right` slot and
//     the avatar. It scrolls with the page, EXCEPT when there is a `right` slot:
//     that slot holds timers and counters (a running test, a flashcard session),
//     so the header then stays pinned at the top on a strip of canvas.
//     The `right` slot was written for the ink bar (white text), so from `tab` it
//     sits in a small ink chip and keeps reading well without any page changing.
//
//   <PageHeader title="Learn" subtitle="Pick something new to learn" avatar />
//   <PageHeader title="Fractions" backHref="/learn" />
//   <PageHeader title="Quick test" onBack={leave} right={<Timer />} />   (client pages only)

export interface PageHeaderProps {
  title: ReactNode;
  /** One short line under the title. */
  subtitle?: ReactNode;
  /** Shows the back arrow as a link. */
  backHref?: string;
  /** Shows the back arrow as a button (client pages; use when leaving needs a check). */
  onBack?: () => void;
  /** Spoken name of the back arrow. */
  backLabel?: string;
  /** Anything for the right-hand end (a chip, a timer, an icon button). */
  right?: ReactNode;
  /** Shows the child's avatar (link to Profile) at the right-hand end. */
  avatar?: boolean;
}

const BACK_CLASS =
  'shrink-0 -ml-1 w-12 h-12 rounded-tile flex items-center justify-center text-white active:scale-95 transition-transform ' +
  'tab:ml-0 tab:rounded-control tab:bg-card tab:text-ink tab:border-2 tab:border-ink tab:shadow-hard-sm';

function BackArrow() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function PageHeader({
  title,
  subtitle,
  backHref,
  onBack,
  backLabel = 'Go back',
  right,
  avatar = false,
}: PageHeaderProps) {
  const pinned = right !== undefined && right !== null && right !== false;

  return (
    <header
      className={`sticky top-0 z-40 bg-ink px-4 min-h-[64px] py-2 flex items-center gap-3 tab:gap-4 tab:min-h-0 ${
        pinned
          ? 'tab:bg-canvas tab:pt-4 tab:pb-3 tab:border-b-2 tab:border-line'
          : 'tab:static tab:bg-transparent tab:pt-7 tab:pb-4'
      }`}
    >
      {onBack ? (
        <button type="button" onClick={onBack} aria-label={backLabel} className={BACK_CLASS}>
          <BackArrow />
        </button>
      ) : backHref ? (
        <Link href={backHref} aria-label={backLabel} className={BACK_CLASS}>
          <BackArrow />
        </Link>
      ) : null}
      <div className="flex-1 min-w-0">
        <h1 className="text-white font-display text-title truncate tab:text-ink tab:text-display">{title}</h1>
        {subtitle ? (
          <p className="text-white/70 text-caption truncate tab:text-ink-muted tab:text-body tab:mt-0.5">{subtitle}</p>
        ) : null}
      </div>
      {pinned ? (
        <div className="shrink-0 flex items-center tab:bg-ink tab:rounded-control tab:min-h-[48px] tab:px-3 tab:py-1.5">
          {right}
        </div>
      ) : null}
      {avatar ? <AvatarLink /> : null}
    </header>
  );
}
