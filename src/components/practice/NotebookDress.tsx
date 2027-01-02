'use client';

import Button from '@/components/ui/Button';
import Confetti from '@/components/Confetti';
import { SessionTopBar, SparkySays, XpChip } from './SessionChrome';
import { XpFloat } from './ProgressUI';
import type { AnswerToolsProps, BoardSlotProps, CheerProps, CompanionProps, SessionTopSlotProps, XpGainProps } from './dressSlots';

// The practice screen's slots as the Notebook look has always drawn them (and as
// Adventure draws them while ADVENTURE_QUESTS is off: the same parts in its tokens).
// Each part renders exactly the markup the practice page wrote in place before the dress
// registry existed (src/lib/look/dress.ts); src/lib/__tests__/adventureDress.test.ts
// compares them. Nothing here may change what Notebook shows.

/** The top bar: back, where the child is, progress, the level control, XP and voice. */
export function NotebookSessionTop({ bar, xp, voice }: SessionTopSlotProps) {
  return <SessionTopBar {...bar} right={<><XpChip xp={xp} />{voice}</>} />;
}

/** Nothing around the question card. */
export function NotebookBoard({ children }: BoardSlotProps) {
  return <>{children}</>;
}

/** Phones, before answering: a hint and the working space. From `tab` both are in the working pane. */
export function NotebookAnswerTools({ showHint, onHint, onWork }: AnswerToolsProps) {
  return (
    <>
      {showHint && (
        <Button variant="reward" icon="hint" className="flex-none w-14 px-0 tab:hidden" onClick={onHint}>
          <span className="sr-only">Need a hint?</span>
        </Button>
      )}
      <Button variant="secondary" icon="pencil-pad" className="flex-1 tab:hidden" onClick={onWork}>
        Working space
      </Button>
    </>
  );
}

/** Sparky's last line in a speech bubble, and the way into the chat (the floating button is hidden in a session). */
export function NotebookCompanion({ mood, caption, onAskSparky }: CompanionProps) {
  return (
    <>
      <SparkySays mood={mood} caption={caption} />
      <Button variant="secondary" full icon="chat" onClick={onAskSparky}>
        Ask Sparky
      </Button>
    </>
  );
}

/** The +XP float in the middle of the screen. */
export function NotebookXpGain({ amount }: XpGainProps) {
  return <XpFloat amount={amount} />;
}

/** The mini confetti on a right answer. */
export function NotebookCheer({ onDone }: CheerProps) {
  return <Confetti variant="mini" onDone={onDone} />;
}
