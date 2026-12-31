import type { ReactNode } from 'react';
import type { SparkyMood } from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Card, { cardClass } from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import Note from '@/components/ui/Note';
import SectionTitle from '@/components/ui/SectionTitle';
import Icon, { type IconName } from '@/components/ui/Icon';

// Parts shared by the Learn sub-pages (lessons, hands-on, concept trainer,
// examples, stories, strategies, mistakes, concept map), in both looks.
// They are thin layers over the shared parts in src/components/ui and the design
// tokens. No hooks, so server and client components can both render them.

// ── The page ─────────────────────────────────────────────────────────────────

export interface LearnSubPageProps {
  title: ReactNode;
  subtitle?: ReactNode;
  backHref?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: ReactNode;
  /** Sparky's note about the page (a <SparkyIntro>): at the top on a phone and tablet, in the side pane on a laptop. */
  intro?: ReactNode;
  /** More for the laptop side pane, under the intro (what to try next). Laptop only. */
  side?: ReactNode;
  children: ReactNode;
}

/**
 * A Learn sub-page that browses (a list, a hub, a reading page):
 *
 *   Phone: one column: Sparky's note, then the content.
 *   Tablet: the same column across the width (lists inside go two to a row).
 *   Laptop: the content beside a 320px side pane (Sparky's note, what to try
 *     next) that stays in view; a pencil doodle in the corner.
 *
 * The note is rendered once and moved by the grid, so it is never in the page twice.
 */
export function LearnSubPage({ title, subtitle, backHref, onBack, backLabel = 'Back', right, intro, side, children }: LearnSubPageProps) {
  const hasSide = Boolean(intro) || Boolean(side);
  return (
    <WidePage className="relative max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <Doodle />
      <PageHeader title={title} subtitle={subtitle} backHref={backHref} onBack={onBack} backLabel={backLabel} right={right} />
      <div
        className={`px-4 pt-5 tab:pt-1 grid grid-cols-1 gap-6 items-start ${
          hasSide ? 'lap:grid-cols-[minmax(0,1fr)_320px] lap:gap-8' : ''
        }`}
      >
        {hasSide ? (
          <div className="min-w-0 space-y-6 lap:col-start-2 lap:row-start-1 lap:sticky lap:top-6">
            {intro}
            {side ? <div className="hidden lap:block">{side}</div> : null}
          </div>
        ) : null}
        <div className="min-w-0 space-y-6 lap:col-start-1 lap:row-start-1">{children}</div>
      </div>
    </WidePage>
  );
}

/**
 * A pencil squiggle for the laptop page corner (decoration only). The wrapper
 * follows --doodle-display: no box in Notebook, hidden in Adventure.
 */
function Doodle() {
  return (
    <span aria-hidden="true" className="[display:var(--doodle-display)]">
      <svg
        viewBox="0 0 120 56"
        width={120}
        height={56}
        aria-hidden="true"
        focusable="false"
        className="hidden lap:block absolute right-24 top-8 text-ink-muted/50 pointer-events-none"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#rough)"
      >
        <path d="M6 44c10-30 22-34 30-14s18 18 26-4 18-20 26-2 14 20 26-2" />
      </svg>
    </span>
  );
}

/** Sparky's hello at the top of a list page: what it is, and how it works. A sticky note with Sparky beside it. */
export function SparkyIntro({ title, line, mood = 'hello' }: { title: ReactNode; line?: ReactNode; mood?: SparkyMood }) {
  return (
    <Note sparky={mood} sparkySize={56} title={title}>
      {line ?? null}
    </Note>
  );
}

export interface TryNextItem {
  href: string;
  title: string;
  sub?: string;
  icon: IconName;
}

/** "Try next": a few other ways to learn, for the laptop side pane. */
export function TryNext({ items }: { items: TryNextItem[] }) {
  return (
    <Card as="section" aria-label="Try next">
      <SectionTitle as="h2" size="title">Try next</SectionTitle>
      <ul className="space-y-3 mt-3">
        {items.map((item) => (
          <li key={item.href}>
            <ListRow href={item.href} icon={item.icon} title={item.title} sub={item.sub} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ── Filters ──────────────────────────────────────────────────────────────────

/**
 * One choice in a row of filters (a grade, a category): a notebook chip, 48px
 * tall. Chosen: ink outline on the action wash with a tick (chosen, not "right").
 */
export function FilterChip({
  selected,
  onClick,
  icon,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-[48px] px-4 rounded-full text-label font-extrabold border-2 shrink-0 flex items-center gap-1.5 transition-[border-color,transform] duration-150 active:scale-[0.97] ${
        selected
          ? 'bg-action-soft text-ink border-line-strong shadow-hard-xs [--icon-fill:var(--color-icon-action)]'
          : 'bg-card text-ink border-line hover:border-line-strong [--icon-fill:transparent]'
      }`}
    >
      {selected ? <Icon name="check" size={18} /> : icon ? <Icon name={icon} size={20} /> : null}
      {children}
    </button>
  );
}

/** A row of filter chips that wraps (or scrolls sideways inside itself with `scroll`). */
export function FilterRow({ label, scroll = false, children }: { label: string; scroll?: boolean; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`flex gap-2 ${scroll ? 'overflow-x-auto pb-1 -mx-4 px-4 tab:mx-0 tab:px-0 tab:flex-wrap tab:overflow-visible' : 'flex-wrap'}`}
    >
      {children}
    </div>
  );
}

// ── Small pictures ───────────────────────────────────────────────────────────

/** The arrow at the end of a card that opens and closes. */
export function OpenChevron({ open }: { open: boolean }) {
  return (
    <Icon
      name="chevron-down"
      size={22}
      className={`text-ink-muted [--icon-fill:transparent] motion-safe:transition-transform motion-safe:duration-200 ${open ? 'rotate-180' : ''}`}
    />
  );
}

/** The arrow at the end of a row that goes somewhere. */
export function GoChevron() {
  return <Icon name="chevron-right" size={22} className="text-ink-muted [--icon-fill:transparent]" />;
}

/** A 48px tile holding one drawn icon, at the start of a card. */
export function IconTile({ icon, className = 'bg-soft' }: { icon: IconName; className?: string }) {
  return (
    <span
      className={`w-12 h-12 rounded-tile border-2 border-[color:var(--card-line)] grid place-items-center shrink-0 text-ink ${className}`}
      aria-hidden="true"
    >
      <Icon name={icon} size={28} />
    </span>
  );
}

// ── Boxes inside an opened card ──────────────────────────────────────────────

export type InfoTone = 'soft' | 'plain' | 'success' | 'retry' | 'hint';

const BOX_TONE: Record<InfoTone, string> = {
  soft: 'bg-soft border-line',
  plain: 'bg-card border-line',
  success: 'bg-success-soft border-success',
  retry: 'bg-retry-soft border-retry',
  hint: 'bg-hint border-dashed border-hint-ink',
};
const BOX_LABEL: Record<InfoTone, string> = {
  soft: 'text-ink-muted',
  plain: 'text-ink-muted',
  success: 'text-success',
  retry: 'text-retry',
  hint: 'text-hint-ink',
};

/** A labelled box inside an opened card: "When to use", "How to fix it". For Sparky's lines use the shared Note. */
export function InfoBox({
  label,
  tone = 'soft',
  icon,
  children,
}: {
  label?: string;
  tone?: InfoTone;
  icon?: IconName;
  children: ReactNode;
}) {
  return (
    <div className={`rounded-control border-2 p-3 flex items-start gap-2.5 ${BOX_TONE[tone]}`}>
      {icon ? <Icon name={icon} size={24} className="shrink-0 text-ink mt-0.5 [--icon-fill:transparent]" /> : null}
      <div className="flex-1 min-w-0">
        {label ? <p className={`text-caption font-extrabold ${BOX_LABEL[tone]}`}>{label}</p> : null}
        <div className={`text-body text-ink ${label ? 'mt-0.5' : ''}`}>{children}</div>
      </div>
    </div>
  );
}

// ── Cards that open ──────────────────────────────────────────────────────────

/**
 * The list of cards on a reading page: one column on a phone, two from `tab`.
 * An opened card spans both columns so its text gets a comfortable measure.
 */
export function CardGrid({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <ul className={`grid grid-cols-1 gap-3 items-start tab:grid-cols-2 tab:gap-4 tab:grid-flow-row-dense ${className}`}>{children}</ul>;
}

export interface ExpandCardProps {
  open: boolean;
  onToggle: () => void;
  /** The picture at the start (an IconTile or a TopicSticker). */
  lead?: ReactNode;
  /** A line of chips above the title. */
  meta?: ReactNode;
  title: ReactNode;
  /** One line under the title while the card is shut. */
  sub?: ReactNode;
  /** A line under the title that stays when the card is open (counts, chips). */
  foot?: ReactNode;
  /** What shows when it is open. */
  children: ReactNode;
  id?: string;
  /** Span both columns of a CardGrid when open (default true). */
  spanWhenOpen?: boolean;
  className?: string;
}

/**
 * A notebook card whose header is a button that opens it (aria-expanded).
 * Open, it gets the ink outline, and its text keeps a reading measure (about 65 characters).
 */
export function ExpandCard({ open, onToggle, lead, meta, title, sub, foot, children, id, spanWhenOpen = true, className = '' }: ExpandCardProps) {
  return (
    <li
      id={id}
      className={cardClass({
        pad: 'none',
        className: `min-w-0 ${open ? `border-line-strong shadow-hard ${spanWhenOpen ? 'tab:col-span-2' : ''}` : ''} ${className}`,
      })}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="w-full min-h-[64px] px-4 py-3 flex items-start gap-3 text-left rounded-card hover:bg-soft transition-colors"
      >
        {lead ? <span className="shrink-0 mt-0.5">{lead}</span> : null}
        <span className="flex-1 min-w-0">
          {meta ? <span className="flex items-center gap-2 flex-wrap mb-1">{meta}</span> : null}
          <span className="block font-display text-title text-ink break-words">{title}</span>
          {!open && sub ? <span className="block text-label text-ink-muted mt-0.5 line-clamp-2">{sub}</span> : null}
          {foot ? <span className="flex items-center gap-2 flex-wrap mt-1.5">{foot}</span> : null}
        </span>
        <span className="shrink-0 mt-3">
          <OpenChevron open={open} />
        </span>
      </button>
      {open ? (
        <div className="px-4 pb-4 pt-3 border-t-2 border-line animate-fade-in">
          <div className="max-w-[65ch] space-y-3">{children}</div>
        </div>
      ) : null}
    </li>
  );
}
