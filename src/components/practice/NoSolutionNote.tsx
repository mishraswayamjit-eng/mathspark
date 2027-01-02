'use client';

import Note from '@/components/ui/Note';
import AskSparkyButton from '@/components/shell/AskSparkyButton';

/**
 * Shown after an answer when the question has no worked solution to show (no
 * real steps): a kind, true line and a clear way to ask Sparky, never an empty
 * "solution". Used by the practice result panel and the skill-drill screen.
 */
export default function NoSolutionNote() {
  return (
    <Note sparky="kind" sparkySize={48} under="var(--color-card)" actions={<AskSparkyButton />}>
      This one has no worked solution yet. Sparky can go through it with you, one step at a time.
    </Note>
  );
}
