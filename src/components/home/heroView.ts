// What Home's "Next up" hero says and where it goes, worked out once from the
// same data for both of its views (the Notebook card and the Adventure place).
// Pure: no React, so the words of both views are checked in one unit test.
//
// The wording here is the wording the Notebook card has always used
// (NextActionCard and HeroCard); the Adventure view only draws it differently.

import type { IconName } from '@/components/ui/Icon';
import type { NextAction } from '@/lib/brain/nextAction';
import type { ContinueTopic } from '@/lib/student/homeView';
import { actionIcon } from '@/lib/student/thenList';

/** The hero button's words for each kind of action. */
export const BUTTON_LABEL: Record<string, string> = {
  lesson: 'Start the lesson',
  hands_on: 'Start the lesson',
  explain: "Let's go",
  review: 'Start the review',
  flashcards: 'Open my cards',
  drill: 'Start the drill',
  strategy: 'Show me the trick',
  mock: 'Start the test',
  practice: "Let's go",
};

export interface HeroView {
  title: string;
  reason: string;
  href: string;
  buttonLabel: string;
  /** Topic-tree id: the hero is about this topic (its sticker, its family's place). */
  topicId?: string;
  /** Drawn icon when there is no topic. */
  icon: IconName;
  /** First day: Sparky instead of a sticker. */
  sparky: boolean;
  /** "About N min" when above 0. */
  minutes?: number;
  /** The suggestion this came from, to record "shown" and "taken". */
  action: NextAction | null;
}

/**
 * The first suggestion when there is one; else the topic to carry on with; else a
 * welcome for a child who has not practised yet.
 */
export function heroView(actions: readonly NextAction[], continueTopic: ContinueTopic | null): HeroView {
  const first = actions.length > 0 ? actions[0] : null;
  if (first) {
    return {
      title: first.title,
      reason: first.reason,
      href: first.href,
      buttonLabel: BUTTON_LABEL[first.actionType] || "Let's go",
      topicId: first.nodeId,
      icon: actionIcon(first.actionType),
      sparky: false,
      minutes: first.minutes,
      action: first,
    };
  }
  if (continueTopic) {
    return {
      title: continueTopic.isNew ? `Start ${continueTopic.topicName}` : `Carry on with ${continueTopic.topicName}`,
      reason: continueTopic.reason || 'Pick up where you left off.',
      href: continueTopic.url,
      buttonLabel: "Let's go",
      topicId: continueTopic.topicId,
      icon: 'star',
      sparky: false,
      action: null,
    };
  }
  return {
    title: 'Welcome to MathSpark!',
    reason: 'Pick a topic and try your first few questions.',
    href: '/chapters',
    buttonLabel: 'Start',
    icon: 'star',
    sparky: true,
    action: null,
  };
}
