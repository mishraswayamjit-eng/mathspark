import { PAST_PAPER_NEUTRAL_LABEL } from '@/lib/pastPapers';

/**
 * The kind of a practice test (`MockTest.type`), in the words the Tests screen
 * uses. Pure: safe for server and client code. `pastPapersOn` is the
 * PAST_PAPERS_ENABLED switch (src/lib/pastPapers.ts): with it off, a past-paper
 * test already taken is not called a past paper.
 */
export function testTypeLabel(type: string, pastPapersOn: boolean = true): string {
  if (type === 'quick') return 'Quick test';
  if (type === 'half') return 'Half paper';
  if (type === 'ipm') return 'Full mock';
  if (type === 'pyq') return pastPapersOn ? 'Past paper' : PAST_PAPER_NEUTRAL_LABEL;
  if (type === 'mega') return 'Mega final';
  if (type === 'timed') return 'Timed set';
  return 'Full paper';
}
