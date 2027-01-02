'use client';

import { createContext, createElement, useContext, type ComponentType, type ReactNode } from 'react';
import { useLook } from './LookProvider';
import type { Look } from './looks';
import { McqOptions, QuestionChips } from '@/components/QuestionCard';
import { ResultPanel, RetryNudge } from '@/components/practice/ResultPanels';
import { SessionEndScreen } from '@/components/practice/StatusScreens';
import {
  NotebookAnswerTools,
  NotebookBoard,
  NotebookCheer,
  NotebookCompanion,
  NotebookSessionTop,
  NotebookXpGain,
} from '@/components/practice/NotebookDress';
import type {
  AnswerOptionsProps,
  AnswerToolsProps,
  BoardSlotProps,
  CheerProps,
  CompanionProps,
  QuestionChipsProps,
  ResultPanelProps,
  RetryNudgeProps,
  SessionEndProps,
  SessionTopSlotProps,
  XpGainProps,
} from '@/components/practice/dressSlots';
import QuestTop from '@/components/adventure/QuestTop';
import QuestBoard from '@/components/adventure/QuestBoard';
import StoryChips from '@/components/adventure/StoryChips';
import AnswerStones from '@/components/adventure/AnswerStones';
import LanternNudge from '@/components/adventure/LanternNudge';
import QuestResult from '@/components/adventure/QuestResult';
import QuestTools from '@/components/adventure/QuestTools';
import QuestCompanion from '@/components/adventure/QuestCompanion';
import SparkFlight from '@/components/adventure/SparkFlight';
import QuestCheer from '@/components/adventure/QuestCheer';
import Camp from '@/components/adventure/Camp';

// The dress registry (design/adventure/ADVENTURE-2-PLAN.md, section 3; owner decision 1,
// 1 Jan 2027): which part draws each presentational slot of an experience screen, per
// look. Today the one experience screen is the practice session
// (src/app/(app)/practice/[topicId]/page.tsx, listed in DRESS_SCREENS in
// src/lib/__tests__/lookPaths.ts). The screen keeps every piece of state, every fetch,
// the grading and the help ladder; it renders `useDress().<Slot>` with the same props in
// every look and never names a look itself.
//
//   Notebook (and Adventure while ADVENTURE_QUESTS is off): the parts as they have always
//   been; the colours come from the look's tokens, so Adventure stays "colours only".
//   Adventure with quests on: the quest parts in src/components/adventure/.
//
// Both dresses fill every slot with a part taking exactly the same props (checked in
// src/lib/__tests__/adventureDress.test.ts).

export interface PracticeDress {
  /** The top of a question screen. */
  SessionTop: ComponentType<SessionTopSlotProps>;
  /** Around the question card. */
  Board: ComponentType<BoardSlotProps>;
  /** The chips above a question (QuestionCard `chipsAs`). */
  QuestionChips: ComponentType<QuestionChipsProps>;
  /** The four options of a question (QuestionCard `optionsAs`). */
  AnswerOptions: ComponentType<AnswerOptionsProps>;
  /** A first miss: the kind line, the first hint, one more go. */
  RetryMoment: ComponentType<RetryNudgeProps>;
  /** The answer and everything after it. */
  ResultMoment: ComponentType<ResultPanelProps>;
  /** Before answering, in the ActionBar (phones). */
  AnswerTools: ComponentType<AnswerToolsProps>;
  /** Sparky in the side pane. */
  Companion: ComponentType<CompanionProps>;
  /** XP the server credited for an answer. */
  XpGain: ComponentType<XpGainProps>;
  /** The cheer on a right answer. */
  Cheer: ComponentType<CheerProps>;
  /** The end of a session. */
  SessionEnd: ComponentType<SessionEndProps>;
}

export type DressName = 'notebook' | 'quest';

export const NOTEBOOK_DRESS: PracticeDress = {
  SessionTop: NotebookSessionTop,
  Board: NotebookBoard,
  QuestionChips,
  AnswerOptions: McqOptions,
  RetryMoment: RetryNudge,
  ResultMoment: ResultPanel,
  AnswerTools: NotebookAnswerTools,
  Companion: NotebookCompanion,
  XpGain: NotebookXpGain,
  Cheer: NotebookCheer,
  SessionEnd: SessionEndScreen,
};

export const QUEST_DRESS: PracticeDress = {
  SessionTop: QuestTop,
  Board: QuestBoard,
  QuestionChips: StoryChips,
  AnswerOptions: AnswerStones,
  RetryMoment: LanternNudge,
  ResultMoment: QuestResult,
  AnswerTools: QuestTools,
  Companion: QuestCompanion,
  XpGain: SparkFlight,
  Cheer: QuestCheer,
  SessionEnd: Camp,
};

export const DRESSES: Readonly<Record<DressName, PracticeDress>> = { notebook: NOTEBOOK_DRESS, quest: QUEST_DRESS };

/** Which dress a look draws: the quest parts only for Adventure with ADVENTURE_QUESTS on. */
export function dressNameFor(look: Look, questsOn: boolean): DressName {
  return look === 'world' && questsOn ? 'quest' : 'notebook';
}

export function dressFor(look: Look, questsOn: boolean): PracticeDress {
  return DRESSES[dressNameFor(look, questsOn)];
}

/**
 * Whether ADVENTURE_QUESTS is on, decided on the server (isAdventureQuestsOn() in
 * src/lib/adventure/switch.ts) and handed down by the app's layout (AppLook). Outside
 * the provider it is off, so a screen with no provider always gets the Notebook dress.
 */
const QuestsContext = createContext<boolean>(false);

export function QuestsSetting({ on, children }: { on: boolean; children?: ReactNode }) {
  return createElement(QuestsContext.Provider, { value: on }, children);
}

/** The dress for the look drawn here (useLook()): NotebookOnly and pre-sign-in pages get Notebook. */
export function useDress(): PracticeDress {
  const { look } = useLook();
  const questsOn = useContext(QuestsContext);
  return dressFor(look, questsOn);
}
