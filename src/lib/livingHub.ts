/**
 * What the Living Maths home (/learn/living) lists for one grade: the topics that have
 * animated explanations, grouped by topic family in the order the Learn tab uses, each
 * with how many questions have one and the real lessons to "watch one" from.
 *
 * Pure: the caller passes the availability (src/lib/livingAvailability.ts, already
 * switched) so this can be tested and drawn on a story page with no database. The
 * lessons are the ones picked in src/lib/living/showcase.ts, which a unit test checks
 * still get their scene from their board; a topic with none picked links to its practice,
 * where "Explain it to me" plays the scenes.
 */

import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { FAMILY_TITLE, topicFamily, type TopicFamily } from '@/data/topicColors';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import { livingLessonsForNode, type LivingLessonCard } from '@/lib/living/showcase';
import type { LivingAvailability } from '@/lib/livingAvailability';

export interface LivingHubTopic {
  nodeId: string;
  name: string;
  /** Questions with an animated explanation (more than 0). */
  served: number;
  /** The lessons to watch for this topic, in home order (may be empty). */
  lessons: LivingLessonCard[];
  /** Practice for the topic: where to go when it has no lesson picked. */
  practiceHref: string;
}

export interface LivingHubFamily {
  family: TopicFamily;
  title: string;
  topics: LivingHubTopic[];
}

export interface LivingHubData {
  /** The grade these topics belong to. */
  grade: number;
  /** All the topics' animated explanations together. */
  served: number;
  families: LivingHubFamily[];
}

function nodeById(id: string): TopicNode | null {
  for (let i = 0; i < TOPIC_TREE.length; i++) if (TOPIC_TREE[i].id === id) return TOPIC_TREE[i];
  return null;
}

/** The home's families and topics; null when nothing is available (switched off). */
export function livingHubData(map: LivingAvailability | null): LivingHubData | null {
  if (!map || map.topics.length === 0) return null;
  const families: LivingHubFamily[] = [];
  for (const t of map.topics) {
    const node = nodeById(t.nodeId);
    if (!node) continue;
    const family = topicFamily(node.id);
    let group = families.find((f) => f.family === family);
    if (!group) {
      group = { family, title: FAMILY_TITLE[family], topics: [] };
      families.push(group);
    }
    group.topics.push({
      nodeId: node.id,
      name: node.name,
      served: t.served,
      lessons: livingLessonsForNode(node.id),
      practiceHref: practiceUrlForNode(node),
    });
  }
  return { grade: map.grade, served: map.served, families };
}

/** "2033" → "2,033" (the same in Indian and international grouping below a lakh). */
export function withCommas(n: number): string {
  const s = String(Math.round(n));
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** The count line a topic row and a chapter row show. */
export function animatedLine(n: number): string {
  return n === 1 ? '1 question with an animated explanation' : `${withCommas(n)} questions with an animated explanation`;
}
