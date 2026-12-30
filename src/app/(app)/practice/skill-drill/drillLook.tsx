import Icon, { type IconName } from '@/components/ui/Icon';
import { topicFamily, type TopicFamily } from '@/data/topicColors';
import { topicIconName } from '@/components/ui/topicIcon';

// How the skill drills look in the Notebook look: each drill topic's family
// colour and drawn icon, and each level's icon. Display only: which levels
// exist, which are open and what a score unlocks are decided elsewhere
// (src/lib/drillUnlock.ts and the drill data).
//
// The drill topic ids (`place_value_number_system`, …) are their own set; their
// families and icons live with every other topic id, in TOPIC_FAMILY
// (src/data/topicColors.ts) and topicIconName (src/components/ui/topicIcon.ts).

/** A drill topic's family and icon. An unknown topic gets the generic family and the book. */
export function drillTopicLook(topicId: string): { family: TopicFamily; icon: IconName } {
  return { family: topicFamily(topicId), icon: topicIconName(topicId) };
}

/** The five levels' drawn icons (Beginner, Explorer, Builder, Thinker, Master). */
const LEVEL_ICON: Readonly<Record<string, IconName>> = {
  L1: 'rocket',
  L2: 'search',
  L3: 'cube',
  L4: 'lightbulb',
  L5: 'trophy',
};

export function levelIconName(levelId: string): IconName {
  return LEVEL_ICON[levelId] ?? 'star';
}

/** A level's icon, decorative (the level's name is always written beside it). */
export function LevelIcon({ levelId, size = 20 }: { levelId: string; size?: number }) {
  return <Icon name={levelIconName(levelId)} size={size} tone="action" />;
}
