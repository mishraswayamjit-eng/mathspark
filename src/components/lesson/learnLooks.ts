import type { IconName } from '@/components/ui/Icon';
import type { TopicFamily } from '@/data/topicColors';

// How the Learn sub-pages draw their topics and categories in the Notebook look:
// a topic family (its colour) and a drawn icon (its sticker). The sub-pages use
// their own topic keys (lesson slugs such as `area-perimeter`, worked-example
// topics such as `hcf_lcm`, concept-map domains), which are not topic ids, so
// they are mapped here rather than in src/data/topicColors.ts. An unknown key
// gets the generic `number` family and the book, so a page never breaks.

export interface TopicLook {
  family: TopicFamily;
  icon: IconName;
}

const FALLBACK: TopicLook = { family: 'number', icon: 'book' };

/** Concept-lesson topics (`LESSON_TOPICS` in src/data/lessonTopics.ts). */
const LESSON_LOOK: Readonly<Record<string, TopicLook>> = {
  fractions: { family: 'parts', icon: 'fractions' },
  'area-perimeter': { family: 'shape', icon: 'area' },
  equations: { family: 'algebra', icon: 'equations' },
  'time-calendar': { family: 'shape', icon: 'time' },
  ratios: { family: 'comparing', icon: 'ratio' },
  geometry: { family: 'shape', icon: 'geometry' },
  'place-value': { family: 'number', icon: 'place-value' },
  decimals: { family: 'number', icon: 'decimals' },
  percentage: { family: 'parts', icon: 'percentage' },
  'hcf-lcm': { family: 'comparing', icon: 'hcf-lcm' },
  'factors-primes': { family: 'comparing', icon: 'factors' },
  integers: { family: 'algebra', icon: 'integers' },
  bodmas: { family: 'algebra', icon: 'bodmas' },
  'squares-roots': { family: 'number', icon: 'squares' },
  sequences: { family: 'algebra', icon: 'sequences' },
  'profit-loss': { family: 'parts', icon: 'profit-loss' },
  'simple-interest': { family: 'parts', icon: 'interest' },
  'addition-subtraction': { family: 'number', icon: 'add-subtract' },
  'multiplication-division': { family: 'number', icon: 'multiply-divide' },
  'algebraic-expressions': { family: 'algebra', icon: 'algebra' },
  'speed-distance-time': { family: 'comparing', icon: 'speed' },
};

export function lessonTopicLook(slug: string): TopicLook {
  return LESSON_LOOK[slug] ?? FALLBACK;
}

/** Concept trainers (`CONCEPT_TRAINERS` in src/data/conceptTrainers.ts), by slug. */
export function trainerLook(slug: string): TopicLook {
  if (slug.indexOf('percent') === 0) return { family: 'parts', icon: 'percentage' };
  if (slug.indexOf('fraction') === 0) return { family: 'parts', icon: 'fractions' };
  return FALLBACK;
}

/**
 * Worked-example and story topics (`hcf_lcm`, `place_value`, `Percentage`…):
 * lower-cased, letters and underscores only, then looked up.
 */
const SUBJECT_LOOK: Readonly<Record<string, TopicLook>> = {
  algebra: { family: 'algebra', icon: 'algebra' },
  equations: { family: 'algebra', icon: 'equations' },
  geometry: { family: 'shape', icon: 'geometry' },
  fractions: { family: 'parts', icon: 'fractions' },
  percentage: { family: 'parts', icon: 'percentage' },
  speed: { family: 'comparing', icon: 'speed' },
  ratio: { family: 'comparing', icon: 'ratio' },
  hcf_lcm: { family: 'comparing', icon: 'hcf-lcm' },
  mensuration: { family: 'shape', icon: 'area' },
  bodmas: { family: 'algebra', icon: 'bodmas' },
  patterns: { family: 'algebra', icon: 'sequences' },
  average: { family: 'shape', icon: 'data' },
  place_value: { family: 'number', icon: 'place-value' },
  squares: { family: 'number', icon: 'squares' },
  money: { family: 'parts', icon: 'percentage' },
  age: { family: 'comparing', icon: 'ages' },
  counting: { family: 'number', icon: 'counting' },
  measurement: { family: 'number', icon: 'measure' },
  integers: { family: 'algebra', icon: 'integers' },
  time_calendar: { family: 'shape', icon: 'time' },
  roman: { family: 'number', icon: 'place-value' },
  sets: { family: 'shape', icon: 'data' },
  data: { family: 'shape', icon: 'data' },
  decimals: { family: 'number', icon: 'decimals' },
};

export function subjectLook(topic: string): TopicLook {
  const key = topic.toLowerCase().replace(/[^a-z_]/g, '');
  return SUBJECT_LOOK[key] ?? FALLBACK;
}

/** Concept-map domains (`meta.domains` in data/concept-map.json). */
const DOMAIN_LOOK: Readonly<Record<string, TopicLook>> = {
  numbers: { family: 'number', icon: 'place-value' },
  arithmetic: { family: 'number', icon: 'add-subtract' },
  factors: { family: 'comparing', icon: 'factors' },
  fractions: { family: 'parts', icon: 'fractions' },
  percentage: { family: 'parts', icon: 'percentage' },
  ratio: { family: 'comparing', icon: 'ratio' },
  algebra: { family: 'algebra', icon: 'algebra' },
  geometry: { family: 'shape', icon: 'geometry' },
  mensuration: { family: 'shape', icon: 'area' },
  speed: { family: 'comparing', icon: 'speed' },
  statistics: { family: 'shape', icon: 'data' },
  squares: { family: 'number', icon: 'squares' },
  patterns: { family: 'algebra', icon: 'sequences' },
  practical: { family: 'comparing', icon: 'clock' },
  advanced: { family: 'algebra', icon: 'rocket' },
};

export function domainLook(domain: string): TopicLook {
  return DOMAIN_LOOK[domain] ?? FALLBACK;
}

/** A category of something that is not a topic (a kind of story, strategy or mistake): just a drawn icon. */
export function categoryIcon(table: Readonly<Record<string, IconName>>, key: string, fallback: IconName = 'book'): IconName {
  return table[key] ?? fallback;
}

/**
 * What a family is called above its rows. The same words as FAMILY_TITLE in
 * src/components/topics/TopicList.tsx (copied, so these client pages do not pull
 * in the whole topic tree).
 */
export const FAMILY_NAME: Readonly<Record<TopicFamily, string>> = {
  number: 'Number',
  algebra: 'Algebra',
  parts: 'Parts and percentages',
  comparing: 'Comparing',
  shape: 'Shape and data',
};
