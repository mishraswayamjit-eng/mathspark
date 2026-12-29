import Icon, { type IconName } from '@/components/ui/Icon';
import type { TopicFamily } from '@/data/topicColors';

// How the skill drills look in the Notebook look: each drill topic's family
// colour and drawn icon, and each level's icon. Display only: which levels
// exist, which are open and what a score unlocks are decided elsewhere
// (src/lib/drillUnlock.ts and the drill data).
//
// The drill topic ids (`place_value_number_system`, …) are their own set, not
// the app's topic ids, so they are mapped here rather than in TOPIC_FAMILY.

const DRILL_TOPIC_LOOK: Readonly<Record<string, { family: TopicFamily; icon: IconName }>> = {
  place_value_number_system: { family: 'number', icon: 'place-value' },
  arithmetic_operations: { family: 'number', icon: 'bodmas' },
  fractions_decimals: { family: 'parts', icon: 'fractions' },
  factors_multiples: { family: 'comparing', icon: 'factors' },
  algebra_equations: { family: 'algebra', icon: 'equations' },
  percentage_profit_loss: { family: 'parts', icon: 'percentage' },
  ratio_proportion: { family: 'comparing', icon: 'ratio' },
  geometry_angles: { family: 'shape', icon: 'angles' },
  area_perimeter_mensuration: { family: 'shape', icon: 'area' },
  speed_time_distance: { family: 'comparing', icon: 'speed' },
  average_statistics: { family: 'shape', icon: 'data' },
  squares_roots_indices: { family: 'number', icon: 'squares' },
  patterns_sequences: { family: 'algebra', icon: 'sequences' },
  money_measurement: { family: 'number', icon: 'measure' },
  time_calendar_clock: { family: 'shape', icon: 'time' },
  age_problems: { family: 'comparing', icon: 'ages' },
};

/** A drill topic's family and icon. An unknown topic gets the generic family and the book. */
export function drillTopicLook(topicId: string): { family: TopicFamily; icon: IconName } {
  return Object.prototype.hasOwnProperty.call(DRILL_TOPIC_LOOK, topicId)
    ? DRILL_TOPIC_LOOK[topicId]
    : { family: 'number', icon: 'book' };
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
