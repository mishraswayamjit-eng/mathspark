'use client';

import Note from '@/components/ui/Note';
import AskSparkyButton from '@/components/shell/AskSparkyButton';

/**
 * Shown after an answer when the question has no worked solution to show (no
 * real steps): a kind, true line and a clear way to ask Sparky, never an empty
 * "solution". Used by the practice result panel and the skill-drill screen.
 */
/** The line, with or without a lesson for the question. */
export function noSolutionLine(hasLesson: boolean): string {
  return hasLesson
    ? 'There is no written solution for this one yet, but the lesson shows it worked out. Sparky can also go through it with you.'
    : 'This one has no worked solution yet. Sparky can go through it with you, one step at a time.';
}

/**
 * `hasLesson`: the question has a lesson ("See it move" on a phone, "Explain it to me"
 * in the working pane from `tab`), so the line points to it instead of saying there is
 * nothing to see.
 */
export default function NoSolutionNote({ hasLesson = false }: { hasLesson?: boolean }) {
  return (
    <Note sparky="kind" sparkySize={48} under="var(--color-card)" actions={<AskSparkyButton />}>
      {noSolutionLine(hasLesson)}
    </Note>
  );
}
