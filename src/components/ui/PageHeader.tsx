import type { ReactNode } from 'react';
import Link from 'next/link';
import AvatarLink from '@/components/shell/AvatarLink';

// The one page header: ink bar, sticky, 64px tall, title in the display face.
// Every screen uses this so height, layering, back arrow and title size never drift.
// No hooks, so server and client pages can both render it.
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
  'shrink-0 -ml-1 w-12 h-12 rounded-tile flex items-center justify-center text-white active:scale-95 transition-transform';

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
  return (
    <header className="sticky top-0 z-40 bg-ink px-4 min-h-[64px] py-2 flex items-center gap-3">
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
        <h1 className="text-white font-display text-title truncate">{title}</h1>
        {subtitle ? <p className="text-white/70 text-caption truncate">{subtitle}</p> : null}
      </div>
      {right}
      {avatar ? <AvatarLink /> : null}
    </header>
  );
}
