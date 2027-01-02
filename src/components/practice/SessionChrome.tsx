'use client';

import type { ReactNode } from 'react';
import Sparky, { type SparkyMood } from '@/components/Sparky';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
import TopicSticker from '@/components/ui/TopicSticker';
import { LEVEL_LABEL, MIXED_LABEL, PRACTICE_LEVELS, levelForPractice, levelIsEmpty, type LevelCounts, type PracticeLevel } from '@/lib/practice/level';

// The frame around a practice question (practice.html), shared by the session
// screen and the developer story page so both draw exactly the same thing.
// Layout only: every handler and every piece of state comes from the screen.

/**
 * The top of a question screen: back, where the child is, the progress, and
 * whatever the screen puts at the right (XP, the voice button).
 *   Phone: two rows (back, title, right; then the progress).
 *   From `tab`: one row, with the topic's sticker and a second line under the title.
 * A session kept to one chapter ("Pick a chapter") names it quietly under the title on
 * every screen size, in place of the second line.
 */
/**
 * Extra classes for the practice <Stage>. The side column stretches beside the
 * stage (so the docked working pane can stay in view), and on a phone the
 * actions slot is drawn last: the fixed ActionBar's spacer then sits at the end
 * of the page instead of between the question and Sparky, and nothing in the
 * side is left under the bar. Visual order only; reading order is unchanged.
 */
export const PRACTICE_STAGE_CLS =
  '[&>[data-stage=side]]:self-stretch [&>[data-stage=footer]]:order-last tab:[&>[data-stage=footer]]:order-none';

export function SessionTopBar({
  onBack,
  backLabel = 'Back to practice',
  topic,
  title,
  subtitle,
  chapterName,
  levelName,
  level,
  onPickLevel,
  levelCounts,
  progress,
  help,
  right,
}: {
  onBack: () => void;
  /** Spoken name of the back button. */
  backLabel?: string;
  /** Topic id for the sticker (tablet and laptop). */
  topic: string;
  title: string;
  subtitle?: string;
  /** The chapter the session keeps to, when the child picked one. */
  chapterName?: string;
  /** The level the session keeps to, when the child picked one ("Pick a level"), e.g. "Hard". */
  levelName?: string;
  /**
   * With `onPickLevel`, the chip becomes a control beside the progress: the child can
   * change the level (or go back to Mixed) without leaving the session. `level` is the
   * level now (null or absent is Mixed).
   */
  level?: PracticeLevel | null;
  onPickLevel?: (level: PracticeLevel | null) => void;
  /** How many questions each level can serve in this session's pool: an empty level is offered disabled. */
  levelCounts?: LevelCounts | null;
  progress: ReactNode;
  /**
   * A help control (Ask Sparky) at the end of the progress row, after the level control:
   * on a phone the first row is full (back, title, XP, voice), the second has room.
   */
  help?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 mb-4 lap:grid-cols-[auto_minmax(0,auto)_minmax(0,1fr)_auto] tab:gap-x-4 tab:mb-5">
      <IconButton label={backLabel} icon="back" onClick={onBack} />
      <div className="min-w-0 flex items-center gap-3 lap:max-w-[320px]">
        <span className="hidden tab:block flex-shrink-0">
          <TopicSticker topic={topic} size="sm" />
        </span>
        <div className="min-w-0">
          {/* The screen's one top-level heading (where the child is), and a quiet chip for a picked level. */}
          <div className="min-w-0 flex items-center gap-2">
            <h1 className="min-w-0 font-display text-title text-ink leading-tight truncate" title={title}>{title}</h1>
            {levelName && !onPickLevel ? (
              <span className="flex-shrink-0 rounded-full border-2 border-line-strong bg-soft px-2 text-caption font-extrabold text-ink whitespace-nowrap" data-testid="practice-level">
                {levelName}
              </span>
            ) : null}
          </div>
          {chapterName ? (
            <p className="text-caption font-bold text-ink-muted truncate" title={chapterName} data-testid="practice-chapter">
              {chapterName}
            </p>
          ) : subtitle ? (
            <p className="hidden tab:block text-caption font-bold text-ink-muted truncate">{subtitle}</p>
          ) : null}
        </div>
      </div>
      <div className="col-span-3 row-start-2 min-w-0 flex items-center gap-3 lap:col-span-1 lap:row-start-1 lap:col-start-3">
        <div className="min-w-0 flex-1">{progress}</div>
        {onPickLevel ? (
          <select
            aria-label="Level"
            data-testid="practice-level-pick"
            value={level ?? 'mixed'}
            onChange={(e) => onPickLevel(levelForPractice(e.target.value))}
            className="flex-shrink-0 min-h-[48px] rounded-full border-outline border-line-strong bg-card pl-3 pr-2 text-label font-extrabold text-ink"
          >
            <option value="mixed">{MIXED_LABEL}</option>
            {PRACTICE_LEVELS.map((l) => {
              // A level with no question here stays in the list, disabled, with a kind word.
              const empty = levelIsEmpty(levelCounts, l) && l !== level;
              return (
                <option key={l} value={l} disabled={empty}>
                  {empty ? `${LEVEL_LABEL[l]} (none yet)` : LEVEL_LABEL[l]}
                </option>
              );
            })}
          </select>
        ) : null}
        {help}
      </div>
      <div className="col-start-3 row-start-1 flex items-center gap-2 lap:col-start-4">
        {right}
      </div>
    </header>
  );
}

/** The session's XP so far (what the server has credited). A white chip in Notebook, a soft gold pill in Adventure (the --xp-chip-* tokens). */
export function XpChip({ xp }: { xp: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 min-h-[48px] px-2.5 tab:px-3 rounded-[var(--xp-chip-radius)] border-outline border-line bg-[color:var(--xp-chip-bg)] text-label font-extrabold text-[color:var(--xp-chip-ink)] whitespace-nowrap">
      <Icon name="star" size={22} tone="star" />
      {xp} XP
    </span>
  );
}

/**
 * Sparky's last line (the tutor's reaction) in a speech bubble, for the side
 * pane. The live paragraph is always there, empty when there is nothing to
 * say, so a new line is announced to screen readers; meanwhile the bubble
 * shows a quiet standing line that is not announced.
 */
export function SparkySays({ mood, caption }: { mood: SparkyMood; caption: string }) {
  return (
    <div className="flex items-end gap-2">
      <div className="flex-shrink-0" aria-hidden="true">
        <Sparky mood={mood} size={64} />
      </div>
      <div className="flex-1 min-w-0 bg-card border-outline border-line-strong shadow-card rounded-[var(--practice-bubble-radius)] px-3.5 py-3 text-body font-bold text-ink leading-snug [overflow-wrap:anywhere]">
        <p aria-live="polite" className={caption ? '' : 'sr-only'}>
          {caption}
        </p>
        {!caption && <p>Take your time. You can work it out in the working space.</p>}
      </div>
    </div>
  );
}

/**
 * The side pane's layout: Sparky (and his button) and the working pane.
 * Phone: Sparky only (the working space opens as a sheet). Tablet held
 * upright: Sparky and the pane side by side under the stage; a lesson playing
 * in the pane takes the whole width under Sparky (`wide` on the WorkPaneDock).
 * From 1180px: one column beside the stage, the pane first.
 *
 * `stick` (from 1180px): the pane and Sparky stay in view together beside a long
 * result, as one block no taller than the screen. The pane gives way (it scrolls
 * inside itself), so it never covers Sparky's speech bubble. Pass the same `stick`
 * to the WorkPaneDock.
 */
export function SidePane({ sparky, pane, stick = false }: { sparky: ReactNode; pane: ReactNode; stick?: boolean }) {
  return (
    <div
      className={`h-full grid gap-4 content-start tab:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] tab:items-start min-[1180px]:grid-cols-1 ${
        stick ? 'min-[1180px]:h-auto min-[1180px]:sticky min-[1180px]:top-4 min-[1180px]:max-h-[calc(100vh-32px)] min-[1180px]:flex min-[1180px]:flex-col' : ''
      }`}
    >
      <div className="grid gap-3 content-start min-[1180px]:order-2 min-[1180px]:shrink-0">{sparky}</div>
      {pane}
    </div>
  );
}

/**
 * The card the working pane sits in (from `tab`). `stick`: stays in view beside a long
 * result from 1180px, with Sparky (the SidePane's `stick`), scrolling inside itself when
 * the two do not fit the screen. `wide`: a lesson is playing in it, so on a tablet held
 * upright it takes the whole width under Sparky (a phone-wide board, not a narrower one).
 */
export function WorkPaneDock({ children, stick, wide = false }: { children: ReactNode; stick: boolean; wide?: boolean }) {
  return (
    <aside
      aria-label="Working pane"
      className={`hidden tab:block scroll-mt-4 min-[1180px]:order-1 bg-card border-outline border-line-strong shadow-card rounded-card p-4 ${
        wide ? 'tab:col-span-2 min-[1180px]:col-span-1' : ''
      } ${stick ? 'min-[1180px]:min-h-0 min-[1180px]:overflow-y-auto' : ''}`}
    >
      {children}
    </aside>
  );
}
