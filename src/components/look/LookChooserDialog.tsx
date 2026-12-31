'use client';

import { useId, useRef } from 'react';
import IconButton from '@/components/ui/IconButton';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import LookChooser from '@/components/look/LookChooser';
import { CHOOSER_WORDS } from '@/components/look/lookChoice';

/**
 * The chooser in a dialog, over the page (from the Home note's "Choose my look"
 * and the Profile "Look" row). Its paper follows the look, so a tap visibly
 * changes everything behind it too. Escape, the close button or "Carry on"
 * closes it; focus goes back to what opened it (useDialogFocus).
 * Mount it when it opens.
 */
export default function LookChooserDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = `${useId()}-look-title`;
  useDialogFocus(ref, onClose);
  return (
    <div className="fixed inset-0 z-[70] bg-ink/60 flex items-end tab:items-center justify-center p-2 tab:p-6">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="relative w-full max-w-[1000px] max-h-full overflow-y-auto rounded-stage bg-paper px-4 pt-5 pb-6 tab:px-8 tab:pt-8 tab:pb-8 shadow-pop animate-card-pop focus:outline-none"
      >
        <div className="absolute right-3 top-3 tab:right-5 tab:top-5">
          <IconButton icon="close" label={CHOOSER_WORDS.close} onClick={onClose} />
        </div>
        <LookChooser headingId={titleId} onCarryOn={onClose} className="pr-12" />
      </div>
    </div>
  );
}
