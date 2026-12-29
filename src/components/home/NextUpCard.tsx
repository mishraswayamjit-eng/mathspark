import Link from 'next/link';
import Sparky from '@/components/Sparky';
import Icon, { type IconName } from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import { buttonClass } from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';

// The "Next up" card (home.html `.hero`): the one thing to do, as the pane's
// single pop card. A sticker sits over the top-left edge (the topic's sticker
// when the card is about a topic, else a drawn icon on a tile, or Sparky for a
// child who has not started yet), then the kicker, the title, one line of why,
// and ONE link. On a laptop the button moves to the right of the words.
// No hooks: the server page and the client NextActionCard both render it.
// The caller wraps it in the `section aria-label="What to do next"` region.

export interface NextUpCardProps {
  title: string;
  reason: string;
  href: string;
  buttonLabel: string;
  /** Topic-tree id: draws that topic's sticker. */
  topicId?: string;
  /** Drawn icon when there is no topic. */
  icon?: IconName;
  /** Show Sparky in the sticker's place (first day, nothing to carry on with). */
  sparky?: boolean;
  /** Shown as "About N min" when above 0. */
  minutes?: number;
  /** Washi tape on the top edge (Home only: one taped card per pane). */
  tape?: boolean;
  /** Wide layout from `lap` (Home's hero spans two columns there). */
  wide?: boolean;
  onClick?: () => void;
}

export default function NextUpCard({
  title,
  reason,
  href,
  buttonLabel,
  topicId,
  icon = 'star',
  sparky = false,
  minutes,
  tape = false,
  wide = false,
  onClick,
}: NextUpCardProps) {
  let badge;
  if (sparky) {
    badge = (
      <span aria-hidden="true" className="absolute -top-6 left-2">
        <Sparky mood="hello" size={60} />
      </span>
    );
  } else if (topicId) {
    badge = <TopicSticker topic={topicId} size="md" className="absolute -top-4 left-3.5" />;
  } else {
    badge = (
      <span
        aria-hidden="true"
        className="absolute -top-4 left-3.5 w-14 h-14 rounded-[30%] bg-action-soft border-[3px] border-card shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink)] -rotate-[5deg] grid place-items-center text-ink"
      >
        <Icon name={icon} size={32} tone="action" />
      </span>
    );
  }

  return (
    <div
      className={cardClass({
        pop: true,
        tape,
        pad: 'none',
        className: `relative mt-4 px-[18px] pt-[22px] pb-[18px] tab:px-6 tab:pt-6 tab:pb-6 ${
          wide ? 'lap:px-[30px] lap:pt-7 lap:pb-7 lap:grid lap:grid-cols-[minmax(0,1fr)_auto] lap:items-end lap:gap-x-8' : ''
        }`,
      })}
    >
      {badge}
      <div className="min-w-0">
        <p className="pl-[62px] min-h-[30px] text-caption font-extrabold tracking-wide text-ink-muted">Next up for you</p>
        <h2 className="mt-1.5 font-display text-display text-ink leading-tight [overflow-wrap:anywhere]">{title}</h2>
        {reason ? <p className="mt-2 text-body text-ink leading-snug">{reason}</p> : null}
        {typeof minutes === 'number' && minutes > 0 ? (
          <p className="mt-2 inline-flex items-center gap-1.5 text-label font-bold text-ink-muted">
            <Icon name="clock" size={20} tone="none" />
            About {minutes} min
          </p>
        ) : null}
      </div>
      <Link
        href={href}
        onClick={onClick}
        className={buttonClass({ className: `w-full mt-4 ${wide ? 'lap:w-auto lap:mt-0 lap:px-7' : ''}` })}
      >
        {buttonLabel}
        <Icon name="arrow-right" size={22} />
      </Link>
    </div>
  );
}
