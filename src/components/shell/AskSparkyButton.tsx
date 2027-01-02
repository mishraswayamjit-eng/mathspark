'use client';

import { usePathname } from 'next/navigation';
import Button from '@/components/ui/Button';
import { requestOpenSparky } from '@/lib/sparkyContext';
import { isSparkyWidgetHidden } from '@/lib/navVisibility';
import { useStudent } from '@/components/shell/StudentProvider';
import { preloadSparkyPanel } from '@/components/SparkyWidget';

/**
 * "Ask Sparky": opens the Sparky chat panel (the shell's SparkyWidget, through
 * requestOpenSparky) from inside a screen where the child is working, so help is
 * always one tap away: the practice session and skill-drill top bars, lesson levels,
 * Living Maths and hands-on lessons, and a question with no worked solution.
 *
 * Drawn only where the widget runs (a signed-in child, not a running mock test or
 * flashcard session: isSparkyWidgetHidden), so it never opens nothing. What is on
 * screen reaches Sparky through the page's own screen context (src/lib/sparkyContext.ts);
 * the daily message cap is kept by the chat itself.
 *
 * `compact`: icon only on a phone (the label stays as its spoken name), for a top bar.
 * `compact="lap"`: icon only below 1360px, for the practice top bar, where the level
 * control and the progress share the row from 700px.
 * `onInk`: for the ink header bar (PageHeader's `right` slot).
 */
export default function AskSparkyButton({
  compact = false,
  full = false,
  onInk = false,
  className,
  onBeforeOpen,
}: {
  compact?: boolean | 'lap';
  full?: boolean;
  /** On the ink header bar (PageHeader's right slot). */
  onInk?: boolean;
  className?: string;
  /** Runs just before the chat opens: a screen with several questions publishes the one this button belongs to. */
  onBeforeOpen?: () => void;
}) {
  const pathname = usePathname();
  const { student } = useStudent();
  if (!student || isSparkyWidgetHidden(pathname || '')) return null;
  return (
    <span className={full ? 'block w-full' : 'inline-flex flex-shrink-0'} onPointerEnter={preloadSparkyPanel} onTouchStart={preloadSparkyPanel}>
      <Button
        variant={onInk ? 'onInk' : 'secondary'}
        icon="chat"
        full={full}
        hideLabelUnder={compact === 'lap' ? 'lap' : compact ? 'tab' : undefined}
        className={`${compact === 'lap' ? 'px-3 lap:px-4' : compact ? 'px-3 tab:px-4' : ''} ${className ?? ''}`.trim()}
        onClick={() => {
          if (onBeforeOpen) onBeforeOpen();
          requestOpenSparky();
        }}
      >
        Ask Sparky
      </Button>
    </span>
  );
}
