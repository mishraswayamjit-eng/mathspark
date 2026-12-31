import { topicFamily, type TopicFamily } from '@/data/topicColors';
import { getListedTopics, groupByFamily, isExtraTopic } from '@/components/topics/TopicList';
import { pickNextTopic, standingFor, type TopicProgressData } from '@/components/topics/topicStanding';

// What the Learn hub's sea map shows (Adventure look): one place per topic family the
// grade has exam topics in, in the order the topic list shows the families, and which
// place holds the topic to do next. Pure: no React. It reads only what the topic list
// already reads, so the map can never point at a family the list does not show.

export interface LearnMapPlace {
  family: TopicFamily;
  /** The family's exam topics, as the topic list shows them (their ids). */
  topicIds: string[];
  /** 0 to 100: the mean of the family's topics where the child has answered; null when not known. */
  pct: number | null;
}

export interface LearnMap {
  places: LearnMapPlace[];
  /** The family of the topic to do next (the topic list's emphasised row), or null. */
  current: TopicFamily | null;
}

export function learnMap(grade: number, progress: TopicProgressData | null): LearnMap {
  const exam = getListedTopics(grade).filter((n) => !isExtraTopic(n));
  const places = groupByFamily(exam).map((g) => {
    let sum = 0;
    let known = 0;
    for (let i = 0; i < g.nodes.length; i++) {
      const s = standingFor(g.nodes[i], progress);
      if (s) {
        sum += s.pct;
        known += 1;
      }
    }
    return {
      family: g.family,
      topicIds: g.nodes.map((n) => n.id),
      pct: known > 0 ? Math.round(sum / known) : null,
    };
  });
  const next = pickNextTopic(exam, progress);
  return { places, current: next ? topicFamily(next.node.id) : null };
}
