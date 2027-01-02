// The props of the practice screen's dress slots (design/adventure/ADVENTURE-2-PLAN.md,
// section 3). The practice page renders these slots; the registry in
// src/lib/look/dress.ts picks which part fills each one. Both dresses take EXACTLY these
// props (checked in src/lib/__tests__/adventureDress.test.ts), so the page never knows
// which dress it is drawing, and every handler and piece of state stays in the page.
//
// Types only: no look, no React component, nothing that grades or stores.

import type { ComponentProps, ReactNode } from 'react';
import type { SparkyMood } from '@/components/Sparky';
import type { AnswerKey } from '@/types';
import type { PracticeLevel } from '@/lib/practice/level';
import type { SessionTopBar } from './SessionChrome';
import type { RetryNudge } from './ResultPanels';

export type { AnswerOptionsProps, QuestionChipsProps } from '@/components/QuestionCard';
export type { ResultPanelProps } from './ResultPanels';
export type { SessionEndProps } from './StatusScreens';

/** The first-miss nudge's props (RetryNudge). */
export type RetryNudgeProps = ComponentProps<typeof RetryNudge>;

/**
 * Where the session stands, for the parts that draw it (the Adventure trail and story
 * chips). Worked out by the page from its own state every render; never stored or sent.
 */
export interface QuestInfo {
  /** The session's graded first answers so far, in order (true = right first time). */
  results: boolean[];
  /** Index of the main-session question on screen (0-based). */
  index: number;
  /** Questions in the session (LESSON_SIZE). */
  total: number;
  /** The question on screen has been answered (a first miss with one more go counts). */
  answered: boolean;
  /** Its answer is showing: the help ladder for it is over. */
  settled: boolean;
  /** The graded first answer on screen was right. */
  firstRight: boolean;
  /** The option chosen first (the graded answer), once answered. */
  firstPick: AnswerKey | null;
  /** The review round ("Look again with Sparky"). */
  reviewing: boolean;
  /** Which review question, in the review round. */
  review?: { index: number; total: number };
  /** The question on screen is Hard: a Challenge stone (a label only). */
  challenge: boolean;
  /** The level the session keeps to; null is Mixed. */
  level: PracticeLevel | null;
  /** The chapter the session keeps to, when one was picked. */
  chapterName?: string;
  /** The topic (or chapter/grade) id whose family the scene shows. */
  topic: string;
  /** The first letter of the child's name, for the pennant (empty when not known). */
  childInitial: string;
  /** XP the server has credited in this session. */
  xp: number;
  /** The session is on a topic ladder (warm-up to exam): its strip is shown too. */
  onLadder: boolean;
}

/** The top of a question screen. */
export interface SessionTopSlotProps {
  /** Exactly what the Notebook top bar takes, except `right` (built from `xp` and `voice`). */
  bar: Omit<ComponentProps<typeof SessionTopBar>, 'right'>;
  /** XP the server has credited in this session. */
  xp: number;
  /** The voice settings button. */
  voice: ReactNode;
  quest: QuestInfo;
}

/** Around the question card. */
export interface BoardSlotProps {
  quest: QuestInfo;
  children: ReactNode;
}

/** Before answering, in the ActionBar: the hint, the working space and (Adventure) Ask Sparky. */
export interface AnswerToolsProps {
  /** The first hint can be opened now (the page's rule, unchanged). */
  showHint: boolean;
  onHint: () => void;
  onWork: () => void;
  /** The Ask Sparky control (it draws nothing where the chat is not available). */
  askSparky: ReactNode;
  quest: QuestInfo;
}

/** Sparky in the side pane, with the way into the chat. */
export interface CompanionProps {
  mood: SparkyMood;
  /** The tutor's last line (deterministic reactions), empty for none. */
  caption: string;
  onAskSparky: () => void;
  quest: QuestInfo;
}

/** XP the server credited for the answer just given (shown only when it is more than 0). */
export interface XpGainProps {
  amount: number;
  quest: QuestInfo;
}

/** The small cheer on a right answer. Calls onDone when it has finished. */
export interface CheerProps {
  onDone: () => void;
  quest: QuestInfo;
}
