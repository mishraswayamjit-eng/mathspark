import type { ReactNode } from 'react';
import Link from 'next/link';
import Glyph, { isIconName, type GlyphValue } from './Glyph';
import Icon from './Icon';
import TopicSticker from './TopicSticker';
import StopMark, { type StopState } from './StopMark';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// The one tappable row (Notebook look, home.html "Today's plan"): a picture at
// the start, a title, one line of help, something at the end. Used for topics,
// lessons, "ways to learn", settings links. At least 64px tall. No hooks, so
// server and client components can both render it.
//
//   <ListRow href="/topic/gr5_fractions" topic="gr5_fractions" title="Fractions" sub="3 of 8 done" />
//   <ListRow href="…" icon="play" title="Watch it move" sub="…" status={{ label: 'New', tone: 'action' }} />
//   <ListRow href="…" icon="lock" title="Not open yet" disabled />
//   <ListRow onClick={open} icon="sound-on" title="Sound" end={<Toggle />} />      (client pages only)
//   <ListRow href="…" stop={{ number: 2, state: 'next' }} title="Level 2" />   a numbered stop (StopMark)
//   <ListRow href="…" emoji="🍕" title="…" />      legacy: still works until Phase 3 ends; use `icon`
//
// Picture: `topic` draws the topic's sticker (its icon on the family colour);
// otherwise `icon` (a drawn icon name or an element) or `emoji` sits in a tile.
// `pop` is the one emphasised row on a screen (ink outline, hard shadow, and an
// indigo "go" square instead of the chevron). In Adventure rows have no outline
// and a soft shadow, the pop row the gold ring, the go square a bottom edge.

export type RowTone = 'neutral' | 'success' | 'strong' | 'hint' | 'retry' | 'action' | 'topic';

export interface ListRowProps {
  title: ReactNode;
  sub?: ReactNode;
  /** Legacy picture for the tile (an emoji). Use `icon` or `topic` in new code. */
  emoji?: string;
  /** Picture for the tile: a drawn icon name (`"lock"`) or an element. Wins over `emoji`. */
  icon?: GlyphValue;
  /** A topic id: the row starts with that topic's sticker, and its progress is in the topic colour. */
  topic?: string;
  /** The family, when there is no topic id (with `icon` for the sticker). */
  family?: TopicFamily;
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
  /** Starts the row with a numbered stop (a level, a session) in its state. Wins over `topic`, `icon` and `emoji`. */
  stop?: { number: number; state: StopState };
  /** Extra classes for the row's frame. */
  className?: string;
}

const TONE: Record<RowTone, string> = {
  neutral: 'bg-soft text-ink border-line',
  success: 'bg-success-soft text-success border-success',
  strong: 'bg-strong-soft text-strong border-strong',
  hint: 'bg-hint text-hint-ink border-hint-ink',
  retry: 'bg-retry-soft text-retry border-retry',
  action: 'bg-action-soft text-action border-action',
  // The family colours of the nearest .t-<family> (a topic Card or row); ink outside one.
  topic:
    'bg-[color:var(--t-wash,var(--color-soft))] text-[color:var(--t-deep,var(--color-ink))] border-[color:var(--t-deep,var(--color-line))]',
};

/**
 * A small label in a pill: "Watched", "New", "Mastered". 13px, weight 800,
 * sentence case. Outlined in Notebook; a filled pill with no outline (and the
 * same size) in Adventure. Tones keep their meaning (success = done right, hint = help,
 * retry = not quite); `topic` takes the family colour it sits in.
 */
export function StatusPill({ label, tone = 'neutral', icon }: { label: string; tone?: RowTone; icon?: GlyphValue }) {
  return (
    <span
      className={`shrink-0 inline-flex items-center gap-1 rounded-full border-outline px-[calc(12px-var(--outline-width))] py-[calc(4px-var(--outline-width))] text-caption font-extrabold whitespace-nowrap [--icon-fill:transparent] ${TONE[tone]}`}
    >
      {icon ? <Glyph value={icon} size={16} /> : null}
      {label}
    </span>
  );
}

export default function ListRow({
  title,
  sub,
  emoji,
  icon,
  topic,
  family,
  tileClass = 'bg-soft',
  href,
  onClick,
  status,
  progress,
  end,
  pop = false,
  disabled = false,
  stop,
  className = '',
}: ListRowProps) {
  const tappable = !disabled && (href !== undefined || onClick !== undefined);
  const fam: TopicFamily | null = family ?? (topic !== undefined ? topicFamily(topic) : null);
  const frame = [
    'w-full text-left flex items-center gap-3 rounded-card px-4 py-3 min-h-[64px]',
    fam ? topicFamilyClasses(fam).scope : '',
    // Disabled is flat, not faded (as Button): a soft fill and the dashed
    // "not yet" outline, with the words at full strength so they stay readable.
    // Otherwise the surface outline (2px, none in Adventure) and the card's
    // shadow (none in Notebook, soft in Adventure); pop: the ink offset, or the
    // gold ring in Adventure.
    disabled
      ? 'border-2 bg-soft border-dashed border-line'
      : pop
        ? 'border-outline bg-card border-line-strong ui-row-pop'
        : 'border-outline bg-card border-line shadow-card',
    tappable ? 'hover:border-line-strong transition-[border-color,transform] duration-150 active:scale-[0.98]' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const pct = typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  let lead: ReactNode = null;
  if (stop) {
    lead = <StopMark number={stop.number} state={stop.state} family={fam ?? undefined} />;
  } else if (fam) {
    lead = (
      <TopicSticker
        topic={topic}
        family={fam}
        icon={isIconName(icon) ? icon : undefined}
        size="sm"
        tilt={pop ? 'right' : 'left'}
        className="mr-1"
      />
    );
  } else if (icon || emoji) {
    lead = (
      <span
        className={`w-12 h-12 rounded-tile border-outline border-line flex items-center justify-center shrink-0 text-ink ${tileClass}`}
        aria-hidden="true"
      >
        <Glyph value={icon || emoji} size={28} />
      </span>
    );
  }

  const inner = (
    <>
      {lead}
      <span className="flex-1 min-w-0">
        <span className="block font-display text-title text-ink">{title}</span>
        {sub ? <span className="block text-label text-ink-muted">{sub}</span> : null}
        {pct !== null ? (
          <span className="ui-meter block h-3 mt-1.5" role="img" aria-label={`${pct}% done`}>
            <span
              className="block h-full ui-hatch"
              style={{ width: `${pct}%` }}
            />
          </span>
        ) : null}
      </span>
      {status ? <StatusPill label={status.label} tone={status.tone} /> : null}
      {end !== undefined ? (
        end
      ) : tappable && pop ? (
        <span className="shrink-0 w-11 h-11 rounded-tile bg-action text-white border-2 border-[color:var(--fill-outline)] grid place-items-center ui-edge-soft [--btn-edge:var(--color-action-edge)] [--icon-fill:transparent]">
          <Icon name="arrow-right" size={22} />
        </span>
      ) : tappable ? (
        <Icon name="chevron-right" size={22} className="text-ink-muted [--icon-fill:transparent]" />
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
