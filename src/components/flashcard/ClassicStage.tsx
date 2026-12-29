import type { ReactNode } from 'react';
import Button from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Note from '@/components/ui/Note';
import Icon, { type IconName } from '@/components/ui/Icon';
import { KeysHint } from './GameParts';

// ── The classic stage: the card, the two answers, how it works ──────────────

export default function ClassicStage({
  card,
  onStillLearning,
  onNailedIt,
}: {
  card: ReactNode;
  onStillLearning: () => void;
  onNailedIt: () => void;
}) {
  return (
    <Stage
      stage={<div className="pt-1 pb-2 tab:pb-4">{card}</div>}
      footer={
        <div className="grid gap-3">
          <ActionBar aria-label="How did that card go?" className="tab:justify-center">
            <Button variant="secondary" icon={<NarrowHidden name="book" />} className="flex-1 tab:flex-none tab:min-w-[220px]" onClick={onStillLearning}>
              Still learning
            </Button>
            <Button variant="good" icon={<NarrowHidden name="check" />} className="flex-1 tab:flex-none tab:min-w-[220px]" onClick={onNailedIt}>
              Nailed it!
            </Button>
          </ActionBar>
          <KeysHint>
            A or left arrow = Still learning · D or right arrow = Nailed it · Tap the card to flip it
          </KeysHint>
        </div>
      }
      side={
        <div className="hidden min-[1180px]:grid gap-4">
          <Note sparky="hello" sparkySize={64} title="How it works">
            Read the card and say the answer in your head. Tap the card to check, then tell me how it went.
          </Note>
          <div className="bg-card border-2 border-line rounded-card p-4 grid gap-2">
            <p className="font-display text-title text-ink">Power levels</p>
            <p className="text-label text-ink-muted">
              Nailed it moves a card up a level, so you see it less often. Still learning brings it back soon.
            </p>
          </div>
        </div>
      }
    />
  );
}

/** The button's icon, left out on narrow phones so both labels fit on one line. */
function NarrowHidden({ name }: { name: IconName }) {
  return (
    <span className="hidden min-[440px]:inline-flex">
      <Icon name={name} size={24} />
    </span>
  );
}
