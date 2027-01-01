'use client';

import Button from '@/components/ui/Button';
import type { AnswerToolsProps } from '@/components/practice/dressSlots';
import { Lantern } from './QuestArt';

// Before answering, in the bar at the bottom of a phone: Sparky's lantern (the first
// hint, the page's own rule for when it can open), the working space and Ask Sparky,
// always in reach and never over the answer stones (the ActionBar keeps its own room).
// From `tab` the working pane beside the question has the hint and the pad, and Ask
// Sparky is in the top row, so this bar is empty there, as in Notebook.

export default function QuestTools({ showHint, onHint, onWork, askSparky }: AnswerToolsProps) {
  return (
    <>
      {showHint && (
        <Button variant="reward" icon={<Lantern size={26} />} className="flex-none px-3 tab:hidden" onClick={onHint}>
          <span className="sr-only">Need a hint? Light the lantern</span>
        </Button>
      )}
      <Button variant="secondary" icon="pencil-pad" className="flex-1 tab:hidden" onClick={onWork}>
        Working space
      </Button>
      {askSparky ? <span className="tab:hidden inline-flex">{askSparky}</span> : null}
    </>
  );
}
