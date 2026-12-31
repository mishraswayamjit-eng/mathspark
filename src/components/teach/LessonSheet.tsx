'use client';

import { useRef, type ReactNode } from 'react';
import { useDialogFocus } from '@/components/ui/useDialogFocus';

/**
 * The sheet a lesson plays in over the practice screen ("See it move"): from the
 * bottom and nearly the full height on a phone, a centred box from `tab`. It has a
 * fixed height, so the player inside (a TeachPlayer with `fill`) can give the board
 * everything the rest leaves; it scrolls only on a screen too short for the board.
 *
 * A dialog (design/DESIGN.md section 8): focus moves in, Tab stays inside, Escape
 * closes, and on closing focus goes back to the button that opened it. Mount it when
 * it opens. The lesson only exists while the sheet is open, so closing it stops the voice.
 */
export default function LessonSheet({
  label,
  onClose,
  closeOnBackdrop = true,
  children,
}: {
  /** The dialog's spoken name. */
  label: string;
  /** Close the sheet (the cross in the player, Escape, a tap outside it). */
  onClose: () => void;
  /** False: a tap outside the sheet does nothing. */
  closeOnBackdrop?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-[95] flex flex-col justify-end focus:outline-none tab:justify-center tab:pl-[var(--shell-left,0px)]"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div className="absolute inset-0 bg-ink/60" onClick={closeOnBackdrop ? onClose : undefined} aria-hidden="true" />
      <div className="relative w-full mx-auto h-[94vh] supports-[height:100dvh]:h-[94dvh] overflow-y-auto overscroll-contain bg-card rounded-t-card border-outline border-b-0 border-line-strong px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom,0px))] animate-slide-up tab:max-w-2xl tab:h-[min(92vh,880px)] tab:rounded-card tab:border-b-outline tab:pb-4">
        {children}
      </div>
    </div>
  );
}
