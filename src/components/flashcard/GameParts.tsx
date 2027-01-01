'use client';

import type { ReactNode } from 'react';
import Confetti from '@/components/Confetti';
import Sparky, { type SparkyMood } from '@/components/Sparky';
import { WidePage } from '@/components/ui/PageColumn';
import IconButton from '@/components/ui/IconButton';
import Icon, { type IconName } from '@/components/ui/Icon';
import LoadingState from '@/components/ui/LoadingState';
import LoadFailed from '@/components/ui/LoadFailed';
import { StatusPill, type RowTone } from '@/components/ui/ListRow';
import { dailyXpCapLine } from '@/lib/xpCapNote';

// The frame shared by every flashcard session and game (every look; the
// nearest designed screen is Practice, design/looks/notebook/practice.html).
// Layout only: every handler and number comes from the session.
//
// The session routes have no navigation at all (isAppChromeHidden), so the
// shell adds no padding; GameScreen adds its own. Phone: one column, actions
// in a fixed ActionBar. From `tab`: the same parts on a wider page, the actions
// inline. From 1180px a session may put tips or stats beside the card (Stage).

// ── Power levels (the Leitner boxes) ─────────────────────────────────────────

/** The six power levels, New (box 0) to Master (box 5). Shown as written. */
export const BOX_NAMES = ['New', 'Rookie', 'Rising', 'Strong', 'Expert', 'Master'];
/** One pill tone per power level, from the role tokens. */
export const BOX_TONES: RowTone[] = ['neutral', 'hint', 'action', 'strong', 'strong', 'success'];
// The same six as text and as bar fills (full class names so Tailwind keeps them).
const BOX_TEXT = ['text-ink-muted', 'text-hint-ink', 'text-action', 'text-strong', 'text-strong', 'text-success'];
const BOX_FILL = ['bg-ink-muted', 'bg-hint-ink', 'bg-action', 'bg-strong', 'bg-strong', 'bg-success'];

export interface BoxTransition {
  cardId: string;
  cardFront: string;
  oldBox: number;
  newBox: number;
  leveledUp: boolean;
  reachedMastery: boolean;
}

// ── The page ─────────────────────────────────────────────────────────────────

/** A session screen: the paper, its own padding, and the full width (no legacy column). */
export function GameScreen({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <WidePage
      className={`min-h-screen bg-paper px-4 pt-3 pb-6 tab:px-8 tab:pt-6 tab:pb-10 lap:px-12 ${className}`}
    >
      <div className="mx-auto w-full max-w-[1320px]">{children}</div>
    </WidePage>
  );
}

/**
 * The top of a session: close, the deck's name, how far through, and whatever
 * the session counts (XP, points, the timer). Phone: two rows (close, title,
 * counts; then the progress). From `tab`: one row.
 */
export function GameTopBar({
  onClose,
  closeHref,
  closeLabel = 'Close',
  title,
  icon,
  sub,
  progress,
  right,
}: {
  onClose?: () => void;
  /** Close as a link (when there is no handler, as while loading). */
  closeHref?: string;
  closeLabel?: string;
  title: ReactNode;
  /** A drawn icon before the title (the game's own). */
  icon?: IconName;
  /** A second line under the title (tablet and laptop). */
  sub?: ReactNode;
  progress?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 mb-4 tab:grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)_auto] tab:gap-x-5 tab:mb-6">
      <IconButton label={closeLabel} icon="close" onClick={onClose} href={onClose ? undefined : closeHref} />
      <div className="min-w-0 flex items-center gap-2.5 tab:max-w-[340px]">
        {icon ? (
          <span className="hidden tab:grid place-items-center w-11 h-11 rounded-tile border-outline border-line-strong bg-card shrink-0" aria-hidden="true">
            <Icon name={icon} size={26} tone="action" />
          </span>
        ) : null}
        <div className="min-w-0">
          <h1 className="font-display text-title tab:text-heading text-ink leading-tight truncate">{title}</h1>
          {sub ? <p className="hidden tab:block text-caption font-bold text-ink-muted truncate">{sub}</p> : null}
        </div>
      </div>
      {progress ? (
        <div className="col-span-3 row-start-2 min-w-0 tab:col-span-1 tab:row-start-1 tab:col-start-3">{progress}</div>
      ) : null}
      <div className="col-start-3 row-start-1 flex items-center gap-2 tab:col-start-4">{right}</div>
    </header>
  );
}

/** A count in the top bar: "3/12", "120 pts", "45s". */
export function CountChip({
  children,
  icon,
  tone = 'plain',
  className = '',
}: {
  children: ReactNode;
  icon?: IconName;
  /** `star`: XP and points. `urgent`: the last seconds (yellow, never red). */
  tone?: 'plain' | 'star' | 'urgent';
  className?: string;
}) {
  const look =
    tone === 'star'
      ? 'bg-card border-line'
      : tone === 'urgent'
        ? 'bg-hint border-hint-ink text-hint-ink'
        : 'bg-card border-line';
  return (
    <span
      className={`relative inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-control border-2 text-label font-extrabold text-ink tabular-nums whitespace-nowrap ${look} ${className}`}
    >
      {icon ? <Icon name={icon} size={20} tone={tone === 'star' || icon === 'streak' ? 'star' : 'none'} /> : null}
      {children}
    </span>
  );
}

/** A thin meter for time or progress. `low` turns it yellow (never red). */
export function Meter({ pct, low = false, label }: { pct: number; low?: boolean; label?: string }) {
  const width = Math.max(0, Math.min(1, pct)) * 100;
  return (
    <div className="ui-meter h-3 w-full" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <div
        className={`h-full rounded-full transition-[width] duration-200 ${low ? 'bg-star' : 'bg-action'}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

/** What shows while a deck is on its way. */
export function GameLoading({ label, title, closeHref = '/flashcards', closeLabel }: { label: string; title?: string; closeHref?: string; closeLabel?: string }) {
  return (
    <GameScreen>
      {title ? <GameTopBar closeHref={closeHref} closeLabel={closeLabel} title={title} /> : null}
      <div className="mx-auto w-full max-w-[680px] pt-2">
        <LoadingState rows={2} shape="card" label={label} />
      </div>
    </GameScreen>
  );
}

/** The deck did not come back (network, server): a kind "try again", never "no cards". */
export function GameLoadFailed({ title, onRetry, closeHref = '/flashcards', closeLabel }: { title: string; onRetry: () => void; closeHref?: string; closeLabel?: string }) {
  return (
    <GameScreen>
      <GameTopBar closeHref={closeHref} closeLabel={closeLabel} title={title} />
      <div className="mx-auto w-full max-w-[560px] pt-2">
        <LoadFailed onRetry={onRetry} />
      </div>
    </GameScreen>
  );
}

// ── The power level of a card ────────────────────────────────────────────────

/** The card's power level: its name and five little bars. */
export function PowerLevel({ box, seen }: { box: number; seen?: number }) {
  const b = box || 0;
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className={`text-label font-extrabold ${BOX_TEXT[b] ?? 'text-ink-muted'}`}>{BOX_NAMES[b] ?? BOX_NAMES[0]}</span>
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((lvl) => (
          <span
            key={lvl}
            className={`w-5 h-2 rounded-full border border-line-strong/20 transition-[background-color] duration-300 ${
              lvl <= b ? BOX_FILL[b] ?? 'bg-ink-muted' : 'bg-line'
            }`}
          />
        ))}
      </div>
      {seen !== undefined && seen > 0 ? (
        <span className="text-caption font-bold text-ink-muted">Seen {seen}x</span>
      ) : null}
    </div>
  );
}

// ── A level-up toast, inside the content area ────────────────────────────────

/** "Power up!" or "Mastered!", for a moment, at the top of the content area. */
export function PowerUpToast({
  show,
  newBox,
  isMastery,
}: {
  show: boolean;
  newBox: number;
  isMastery: boolean;
}) {
  if (!show) return null;
  return (
    <div
      className="fixed top-4 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 z-[60] animate-slide-down max-w-[calc(100vw_-_32px)]"
      role="status"
    >
      <div
        className={`flex items-center gap-3 px-4 py-2.5 rounded-control border-outline border-line-strong shadow-hard-sm ${
          isMastery ? 'bg-success-soft' : 'bg-card'
        }`}
      >
        <Icon name={isMastery ? 'badge' : 'rocket'} size={30} tone={isMastery ? 'success' : 'star'} className="text-ink" />
        <div className="min-w-0">
          <p className="text-label font-extrabold text-ink">{isMastery ? 'Mastered!' : 'Power up!'}</p>
          <p className="text-caption font-bold text-ink-muted">
            {isMastery ? 'Card reached Master level!' : <>Now {BOX_NAMES[newBox]}</>}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── The end of a session ─────────────────────────────────────────────────────

/** One number on the end screen. */
export function StatTile({
  value,
  label,
  icon,
  tone = 'text-ink',
}: {
  value: ReactNode;
  label: string;
  icon?: IconName;
  /** Text colour class for the number (`text-success` for accuracy). */
  tone?: string;
}) {
  return (
    <div className="bg-card border-outline border-line shadow-card rounded-tile px-2 py-3 text-center grid justify-items-center gap-1 min-w-0">
      {icon ? <Icon name={icon} size={26} tone={icon === 'star' || icon === 'streak' ? 'star' : 'action'} /> : null}
      <p className={`font-display text-title tab:text-heading tabular-nums leading-tight ${tone}`}>{value}</p>
      <p className="text-caption font-bold text-ink-muted">{label}</p>
    </div>
  );
}

/** Cards that moved up a power level this session (first few, then "+N more"). */
export function LevelledUpList({
  promoted,
  limit,
  heading,
}: {
  promoted: BoxTransition[];
  limit: number;
  heading: string;
}) {
  if (promoted.length === 0) return null;
  return (
    <div className="bg-success-soft border-2 border-success rounded-tile px-3.5 py-3">
      <p className="text-label font-extrabold text-success mb-1.5 flex items-center gap-2">
        <Icon name="rocket" size={22} tone="success" className="text-ink" />
        {heading}
      </p>
      <ul className="grid gap-1">
        {promoted.slice(0, limit).map((t) => (
          <li key={t.cardId} className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-label font-bold text-ink truncate flex-1 min-w-[8ch]">{t.cardFront}</span>
            <span className="flex items-center gap-1 shrink-0">
              <StatusPill label={BOX_NAMES[t.oldBox] ?? BOX_NAMES[0]} tone={BOX_TONES[t.oldBox] ?? 'neutral'} />
              <Icon name="arrow-right" size={16} className="text-ink-muted" />
              <StatusPill label={BOX_NAMES[t.newBox] ?? BOX_NAMES[0]} tone={BOX_TONES[t.newBox] ?? 'neutral'} />
            </span>
          </li>
        ))}
      </ul>
      {promoted.length > limit ? (
        <p className="text-caption font-bold text-ink-muted mt-1">+{promoted.length - limit} more</p>
      ) : null}
    </div>
  );
}

/**
 * The end of a session or game (follows the practice session's end screen):
 * phone, one column; from `tab`, the celebration on the left (Sparky, the
 * line, the big number, the stats) and what happened and what to do next on
 * the right.
 */
export function SessionEnd({
  mood,
  dance = false,
  confetti = false,
  title,
  line,
  big,
  stats,
  details,
  actions,
}: {
  mood: SparkyMood;
  /** Sparky dances (a great result) instead of bouncing. */
  dance?: boolean;
  confetti?: boolean;
  title: string;
  line?: ReactNode;
  /** The big number and its XP (score, points, correct in 60s). */
  big?: ReactNode;
  /** The row of StatTiles. */
  stats?: ReactNode;
  /** What happened to the cards (levelled up, reset). */
  details?: ReactNode;
  /** The buttons (and "What's next" when there is one). */
  actions: ReactNode;
}) {
  return (
    <GameScreen className="animate-fade-in tab:pt-10">
      {confetti && <Confetti />}
      <div className="mx-auto w-full max-w-[1080px] grid gap-5 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:gap-7 tab:items-start lap:gap-10">
        <section className="ui-card ui-card-pop p-5 tab:p-7 grid justify-items-center gap-4 text-center" aria-label="How it went">
          <div className={dance ? 'animate-sparky-dance' : 'animate-sparky-bounce'}>
            <Sparky mood={mood} size={96} />
          </div>
          <div className="grid gap-1">
            <h1 className="font-display text-display text-ink">{title}</h1>
            {line ? <p className="text-body font-bold text-ink-muted">{line}</p> : null}
          </div>
          {big}
          {stats ? <div className="w-full">{stats}</div> : null}
        </section>
        <div className="grid gap-4">
          {details}
          <div className="grid gap-3">{actions}</div>
        </div>
      </div>
    </GameScreen>
  );
}

/**
 * The XP a session earned, as a stamp, with an optional note beside it. `capped`: the
 * day's XP cap held some back, so a kind line says why (shown even when nothing was earned).
 */
export function XpEarned({ xp, note, capped = false }: { xp: number; note?: ReactNode; capped?: boolean }) {
  const capLine = dailyXpCapLine(capped, xp);
  if (xp <= 0 && !capLine) return null;
  return (
    <div className="grid justify-items-center gap-1 animate-pop-in">
      {xp > 0 ? (
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 bg-star border-2 border-[color:var(--fill-outline)] rounded-control px-3 py-1 font-display text-title text-ink tabular-nums shadow-hard-xs">
            <Icon name="star" size={22} tone="sparky" />+{xp} XP
          </span>
          {note ? <span className="text-label font-bold text-ink-muted">{note}</span> : null}
        </div>
      ) : null}
      {capLine ? <XpCapLine line={capLine} /> : null}
    </div>
  );
}

/** The kind line when the day's XP cap was the reason for less (or no) XP. */
export function XpCapLine({ line }: { line: string }) {
  return (
    <p className="text-label font-bold text-ink-muted text-center" data-testid="xp-cap-line">
      {line}
    </p>
  );
}

/** A big number on the end screen ("120" points, "14" correct). */
export function BigNumber({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="grid justify-items-center gap-0.5">
      <p className="font-display text-display text-ink bg-hint border-outline border-line-strong rounded-control px-5 py-0.5 tabular-nums shadow-hard-xs">
        {value}
      </p>
      <p className="text-label font-bold text-ink-muted">{label}</p>
    </div>
  );
}

// ── Answer options for the timed games ───────────────────────────────────────

export type OptionState = 'open' | 'right' | 'picked' | 'faded';

/**
 * One answer option (Quiz Blitz, Speed Round). Right is green and "not quite"
 * soft red, each with a drawn mark so colour is never the only signal.
 */
export function GameOption({
  id,
  text,
  state,
  onPick,
  disabled,
  compact = false,
}: {
  id: string;
  text: ReactNode;
  state: OptionState;
  onPick: () => void;
  disabled: boolean;
  /** Two columns on a phone (Speed Round): smaller type. */
  compact?: boolean;
}) {
  const look =
    state === 'right'
      ? 'bg-success-soft border-success'
      : state === 'picked'
        ? 'bg-retry-soft border-retry'
        : state === 'faded'
          ? 'bg-card border-line opacity-50'
          : 'bg-card border-line-strong ui-edge ui-press hover:bg-soft';
  const letter =
    state === 'right'
      ? 'bg-success text-card border-success'
      : state === 'picked'
        ? 'bg-retry text-card border-retry'
        : 'bg-soft text-ink border-line';
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      className={`w-full min-h-[56px] flex items-center gap-3 rounded-control px-3.5 py-3 border-2 text-left transition-[transform,box-shadow,background-color] duration-150 ${look} ${
        disabled ? 'cursor-default' : ''
      }`}
    >
      <span className={`shrink-0 w-9 h-9 rounded-tile border-2 grid place-items-center text-label font-black ${letter}`}>{id}</span>
      <span className={`flex-1 min-w-0 font-bold text-ink [overflow-wrap:anywhere] ${compact ? 'text-label tab:text-body' : 'text-body tab:text-question'}`}>
        {text}
      </span>
      {state === 'right' ? <Icon name="check" size={24} tone="none" className="text-success shrink-0" title="Right answer" /> : null}
      {state === 'picked' ? <Icon name="close" size={22} tone="none" className="text-retry shrink-0" title="Your pick" /> : null}
    </button>
  );
}

/** The keyboard line under a game, for laptops. */
export function KeysHint({ children }: { children: ReactNode }) {
  return <p className="hidden tab:block text-caption font-bold text-ink-muted text-center">{children}</p>;
}
