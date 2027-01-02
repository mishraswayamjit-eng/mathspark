'use client';

import { useEffect } from 'react';
import type { CheerProps } from '@/components/practice/dressSlots';

// On a right answer Notebook throws a little confetti. On a quest the cheer is already
// on screen, drawn from the real state (the gold stone pops, Sparky cheers, the pennant
// hops on), so this part draws nothing and only tells the page it is done.

export default function QuestCheer({ onDone }: CheerProps) {
  useEffect(() => {
    onDone();
  }, [onDone]);
  return null;
}
