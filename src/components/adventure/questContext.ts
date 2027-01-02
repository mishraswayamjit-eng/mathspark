'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { QuestInfo } from '@/components/practice/dressSlots';

// Where the quest stands, for the Adventure parts QuestionCard draws inside the board
// (the story chips and the answer stones): QuestBoard provides it around the card.
// Read-only: the practice page owns every piece of state.

const EMPTY: QuestInfo = {
  results: [],
  index: 0,
  total: 10,
  answered: false,
  settled: false,
  firstRight: false,
  firstPick: null,
  reviewing: false,
  challenge: false,
  level: null,
  topic: '',
  childInitial: '',
  xp: 0,
  onLadder: false,
};

export const QuestContext = createContext<QuestInfo>(EMPTY);

export function useQuest(): QuestInfo {
  return useContext(QuestContext);
}

/**
 * True when motion should be skipped: the child asked for reduced motion, or the browser
 * cannot say (the server render and old browsers get the still end state).
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** prefersReducedMotion() as state: true on the server and the first render, then the real answer. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}
