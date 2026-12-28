import type { ReactNode } from 'react';
import Link from 'next/link';

// The one tappable row: tile, title, one line of help, something at the end.
// Used for topics, lessons, "ways to learn", settings links. A row is at least
// 64px tall. No hooks, so server and client components can both render it.
//
//   <ListRow href="/topic/gr5_fractions" emoji="🍕" title="Fractions" sub="3 of 8 done" />
//   <ListRow href="…" emoji="✨" title="…" sub="…" status={{ label: 'Watched', tone: 'success' }} />
//   <ListRow onClick={open} emoji="🔊" title="Sound" end={<Toggle />} />      (client pages only)

export type RowTone = 'neutral' | 'success' | 'strong' | 'hint' | 'retry' | 'action';

export interface ListRowProps {
  title: ReactNode;
  sub?: ReactNode;
  /** Picture for the tile at the start (an emoji). Leave out for a plain row. */
  emoji?: string;
  /** Tile background: a soft colour class such as `bg-success-soft`. */
  tileClass?: string;
  href?: string;
  onClick?: () => void;
  /** A small pill before the chevron, for example "Watched" or "New". */
  status?: { label: string; tone?: RowTone };
  /** 0 to 100: draws a thin meter under the text. */
  progress?: number;
  /** Replaces the chevron (a toggle, a count, a price). */
  end?: ReactNode;
  /** The one emphasised row on a screen. */
  pop?: boolean;
  disabled?: boolean;
}

const TONE: Record<RowTone, string> = {
  neutral: 'bg-soft text-ink border-line',
  success: 'bg-success-soft text-success border-success',
  strong: 'bg-strong-soft text-strong border-strong',
  hint: 'bg-hint text-hint-ink border-hint-ink',
  retry: 'bg-retry-soft text-retry border-retry',
  action: 'bg-card text-action border-action',
};

export function StatusPill({ label, tone = 'neutral' }: { label: string; tone?: RowTone }) {
  return (
    <span className={`shrink-0 inline-flex items-center rounded-full border-2 px-2.5 py-0.5 text-caption ${TONE[tone]}`}>
      {label}
    </span>
  );
}

export default function ListRow({
  title,
  sub,
  emoji,
  tileClass = 'bg-soft',
  href,
  onClick,
  status,
  progress,
  end,
  pop = false,
  disabled = false,
}: ListRowProps) {
  const tappable = !disabled && (href !== undefined || onClick !== undefined);
  const frame = [
    'w-full text-left flex items-center gap-3 bg-card rounded-card border-2 px-4 py-3 min-h-[64px]',
    pop ? 'border-ink shadow-hard-sm' : 'border-line',
    tappable ? 'hover:border-ink transition-[border-color,transform] active:scale-[0.98]' : '',
    disabled ? 'opacity-60' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const pct = typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  const inner = (
    <>
      {emoji ? (
        <span
          className={`w-12 h-12 rounded-tile border-2 border-line flex items-center justify-center text-2xl shrink-0 ${tileClass}`}
          aria-hidden="true"
        >
          {emoji}
        </span>
      ) : null}
      <span className="flex-1 min-w-0">
        <span className="block font-display text-title text-ink">{title}</span>
        {sub ? <span className="block text-label text-ink-muted">{sub}</span> : null}
        {pct !== null ? (
          <span className="ui-meter block h-2.5 mt-1.5" role="img" aria-label={`${pct}% done`}>
            <span className="block h-full bg-success" style={{ width: `${pct}%` }} />
          </span>
        ) : null}
      </span>
      {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
      {end !== undefined ? (
        end
      ) : tappable ? (
        <svg className="shrink-0 text-ink-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M9 5l7 7-7 7" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </>
  );

  if (href !== undefined && !disabled) {
    return (
      <Link href={href} onClick={onClick} className={frame}>
        {inner}
      </Link>
    );
  }
  if (onClick !== undefined) {
    return (
      <button type="button" onClick={onClick} disabled={disabled} className={frame}>
        {inner}
      </button>
    );
  }
  return <div className={frame}>{inner}</div>;
}
