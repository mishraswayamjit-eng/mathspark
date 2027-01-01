/**
 * Everything a topic page can link to, for one topic-tree node.
 *
 * Server only: it reads the content files themselves (strategy bank, stories,
 * flashcards, worked examples, hands-on lessons) and the Living Maths boards, so
 * every row carries the content's real name. Nothing is fetched and no model is
 * called; this only points at content that already exists. A group with nothing
 * mapped is left out.
 *
 * A row is shown only when its content exists for the node's grade: a lesson or
 * trick whose grade range covers it, stories and flashcards tagged for it, solved
 * examples of that topic and grade. So a link never opens an empty page.
 *
 * Where the mapping comes from:
 *   - a node listed in src/data/topicContentMap.ts (Grades 4 and 5) uses that
 *     map and nothing else;
 *   - any other node gets what src/data/conceptTopicMap.ts already links to
 *     exactly this node (flashcards and solved examples);
 *   - "Watch it move" comes from the Living Maths boards: a node some board serves
 *     with its grade open (livingServesNode, src/lib/living/registry.ts) gets the
 *     lessons picked for it in src/lib/living/showcase.ts, or a way in to its kind of
 *     maths. (Grade 4 has no picks yet, so a Grade 4 topic gets no row.)
 */

import type { TopicNode } from '@/data/topicTree';
import type { IconName } from '@/components/ui/Icon';
import { TOPIC_CONTENT_MAP } from '@/data/topicContentMap';
import type { TopicContent } from '@/data/topicContentMap';
import { CONCEPT_TOPIC_MAP } from '@/data/conceptTopicMap';
import { LESSON_TOPICS } from '@/data/lessonTopics';
import { CONCEPT_TRAINERS } from '@/data/conceptTrainers';
import { getFlashcardsByTopic } from '@/data/flashcardData';
import { getLesson } from '@/lib/handsOn/partition';
import { gradeInRange } from '@/lib/sharedUtils';
import { isExtraTopic } from '@/components/topics/TopicList';
import { BOARDS, livingServesNode } from '@/lib/living/registry';
import { LIVING_GROUPS, livingLessonHref, livingLessonsForNode } from '@/lib/living/showcase';
import strategyBank from '../../../../../data/strategy-bank.json';
import storyBank from '../../../../../data/math-stories.json';
import workedExamples from '../../../../../data/worked-examples.json';

export interface TopicLink {
  /** What kind of thing it is: living | lesson | examples | stories | hands-on | trainer | drill | flashcards | trick. */
  kind: string;
  href: string;
  /** The drawn icon for the row (src/components/ui/Icon.tsx). */
  icon: IconName;
  title: string;
  sub: string;
}

/** The two groups of a topic page. Practise is not in `do`: the page puts it first itself. */
export interface TopicGroups {
  watch: TopicLink[];
  do: TopicLink[];
}

interface StrategyMeta {
  id: string;
  name: string;
  emoji?: string;
  description?: string;
  gradeRange?: number[];
}

interface StoryMeta {
  id: string;
  title: string;
  topicId: string;
  gradeRange?: number[];
}

const STRATEGIES: StrategyMeta[] = (strategyBank as unknown as { strategies: StrategyMeta[] }).strategies || [];
const STORIES: StoryMeta[] = (storyBank as unknown as { stories: StoryMeta[] }).stories || [];

/** `${topic}::${grade}` for every worked-example topic and grade that has examples. */
const EXAMPLE_TOPIC_GRADES = new Set<string>(
  ((workedExamples as unknown as { examples: Array<{ topic: string; grade: number }> }).examples || [])
    .map((e) => `${e.topic}::${e.grade}`),
);

/**
 * True when /learn/examples?topic=…&grade=… has something to show: the page
 * filters by exactly that topic and grade.
 */
export function hasWorkedExamples(topic: string, grade: number): boolean {
  return EXAMPLE_TOPIC_GRADES.has(`${topic}::${grade}`);
}

/** How a worked-example topic is written for a child. */
const EXAMPLE_LABEL: Record<string, string> = {
  hcf_lcm: 'HCF & LCM',
  bodmas: 'BODMAS',
  place_value: 'Place value',
  time_calendar: 'Time & calendar',
  speed_distance: 'Speed & distance',
};

function exampleLabel(topic: string): string {
  if (Object.prototype.hasOwnProperty.call(EXAMPLE_LABEL, topic)) return EXAMPLE_LABEL[topic];
  const words = topic.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function pushUnique(list: string[], value: string): void {
  if (list.indexOf(value) === -1) list.push(value);
}

/**
 * The content for a node: its entry in the topic content map, or, when it has
 * none, the flashcard decks and example topics the concept map links to it.
 */
function contentFor(node: TopicNode): { content: TopicContent; flashcardDecks: string[]; exampleTopics: string[] } {
  if (Object.prototype.hasOwnProperty.call(TOPIC_CONTENT_MAP, node.id)) {
    const content = TOPIC_CONTENT_MAP[node.id];
    const flashcardDecks: string[] = [];
    if (content.flashcardTopicId) flashcardDecks.push(content.flashcardTopicId);
    const extraDecks = content.extraFlashcardTopicIds || [];
    for (let i = 0; i < extraDecks.length; i++) pushUnique(flashcardDecks, extraDecks[i]);
    return {
      content,
      flashcardDecks,
      exampleTopics: content.exampleTopic && hasWorkedExamples(content.exampleTopic, node.grade) ? [content.exampleTopic] : [],
    };
  }

  const flashcardDecks: string[] = [];
  const exampleTopics: string[] = [];
  const wantedKey = node.subTopicKey || '';
  const conceptIds = Object.keys(CONCEPT_TOPIC_MAP);
  for (let i = 0; i < conceptIds.length; i++) {
    const mapping = CONCEPT_TOPIC_MAP[conceptIds[i]];
    let linked = false;
    for (let k = 0; k < mapping.practiceLinks.length; k++) {
      const link = mapping.practiceLinks[k];
      if (link.grade === node.grade && link.topicId === node.dbTopicId && (link.subTopicKey || '') === wantedKey) {
        linked = true;
        break;
      }
    }
    if (!linked) continue;
    if (mapping.exampleTopic && hasWorkedExamples(mapping.exampleTopic, node.grade)) pushUnique(exampleTopics, mapping.exampleTopic);
    for (let k = 0; k < mapping.flashcardLinks.length; k++) {
      if (mapping.flashcardLinks[k].grade === node.grade) pushUnique(flashcardDecks, mapping.flashcardLinks[k].topicId);
    }
  }
  return { content: {}, flashcardDecks: flashcardDecks.slice(0, 3), exampleTopics: exampleTopics.slice(0, 3) };
}

/** At most this many "Watch it move" lessons on one topic page; the rest are on the Living Maths home. */
const MAX_LIVING_ROWS = 2;

/**
 * The "Watch it move" rows for a topic a Living Maths board serves. Nothing when
 * no board serves it, its grade is not in LIVING_GRADES, or Living Maths is switched
 * off (LIVING_MATHS=off).
 */
function livingLinks(node: TopicNode): TopicLink[] {
  if (!livingServesNode(node.id)) return [];

  const lessons = livingLessonsForNode(node.id);
  const links: TopicLink[] = [];
  for (let i = 0; i < lessons.length && i < MAX_LIVING_ROWS; i++) {
    links.push({
      kind: 'living',
      href: livingLessonHref(lessons[i].questionId, true),
      icon: 'sparkle',
      title: `Watch it move: ${lessons[i].title}`,
      sub: lessons[i].label,
    });
  }
  if (links.length > 0) return links;

  // No lesson picked for this very topic: point at its kind of maths on the home.
  for (let g = 0; g < LIVING_GROUPS.length; g++) {
    const group = LIVING_GROUPS[g];
    const board = BOARDS.find((b) => b.board === group.board);
    if (!board || !board.nodes.has(node.id)) continue;
    return [{
      kind: 'living',
      href: `/learn/living#${group.board}`,
      icon: 'sparkle',
      title: 'Watch it move',
      sub: `${group.name}: ${group.blurb.charAt(0).toLowerCase()}${group.blurb.slice(1)}`,
    }];
  }
  return [];
}

/**
 * What the practice for this topic is, in one line. `pastPapersOn` is the
 * PAST_PAPERS_ENABLED switch (src/lib/pastPapers.ts): with it off the last step is
 * "Exam-style questions", as the ladder calls it then.
 */
export function practiceSummary(node: TopicNode, pastPapersOn: boolean = true): string {
  if (!node.subTopicKey) return 'Questions that start where you are and grow with you';
  // An extra-practice topic is not a chapter of the real paper, so it has no exam step.
  if (isExtraTopic(node)) return 'Warm-up → Build → Challenge';
  return pastPapersOn
    ? 'Warm-up → Build → Challenge → Real exam questions'
    : 'Warm-up → Build → Challenge → Exam-style questions';
}

/**
 * Everything on a topic page besides the practice itself, in two groups:
 *
 *   Watch: Living Maths ("Watch it move", when a board serves this topic), the
 *          concept lesson, solved examples, stories.
 *   Do:    hands-on lessons, the concept trainer, the skill drill, flashcards, tricks.
 *          (The page puts Practise at the head of this group itself.)
 *
 * A group with nothing in it is left out by the page.
 */
export function buildTopicGroups(node: TopicNode): TopicGroups {
  const { content, flashcardDecks, exampleTopics } = contentFor(node);
  const watch: TopicLink[] = [];
  const todo: TopicLink[] = [];

  // ── Watch: Living Maths ──
  const living = livingLinks(node);
  for (let i = 0; i < living.length; i++) watch.push(living[i]);

  // ── Watch: the concept lessons (only those made for the node's grade) ──
  const lessonSlugs: string[] = [];
  if (content.lessonSlug) lessonSlugs.push(content.lessonSlug);
  const extraLessons = content.extraLessonSlugs || [];
  for (let i = 0; i < extraLessons.length; i++) pushUnique(lessonSlugs, extraLessons[i]);
  for (let s = 0; s < lessonSlugs.length; s++) {
    for (let i = 0; i < LESSON_TOPICS.length; i++) {
      if (LESSON_TOPICS[i].id !== lessonSlugs[s]) continue;
      if (!gradeInRange(LESSON_TOPICS[i].gradeRange, node.grade)) break;
      watch.push({
        kind: 'lesson',
        href: `/learn/lessons/${LESSON_TOPICS[i].id}`,
        icon: 'book',
        title: `Lesson: ${LESSON_TOPICS[i].topic}`,
        sub: LESSON_TOPICS[i].description,
      });
      break;
    }
  }

  // ── Watch: solved examples ──
  for (let i = 0; i < exampleTopics.length; i++) {
    watch.push({
      kind: 'examples',
      href: `/learn/examples?topic=${encodeURIComponent(exampleTopics[i])}&grade=${node.grade}`,
      icon: 'chat',
      title: `Solved examples: ${exampleLabel(exampleTopics[i])}`,
      sub: 'Watch Sparky solve a question, one step at a time',
    });
  }

  // ── Watch: stories (the stories page has no link to one story, so this is one row) ──
  const storyTopicIds = content.storyTopicIds || [];
  const storyTitles: string[] = [];
  for (let i = 0; i < STORIES.length; i++) {
    if (storyTopicIds.indexOf(STORIES[i].topicId) === -1) continue;
    if (!gradeInRange(STORIES[i].gradeRange, node.grade)) continue;
    storyTitles.push(STORIES[i].title);
  }
  if (storyTitles.length > 0) {
    const shown = storyTitles.slice(0, 3).join(', ');
    const more = storyTitles.length > 3 ? ` and ${storyTitles.length - 3} more` : '';
    watch.push({
      kind: 'stories',
      href: '/learn/stories',
      icon: 'paper',
      title: storyTitles.length === 1 ? 'A maths story' : `${storyTitles.length} maths stories`,
      sub: `Look for: ${shown}${more}`,
    });
  }

  // ── Do: hands-on lessons ──
  const handsOnIds = content.handsOnLessonIds || [];
  for (let i = 0; i < handsOnIds.length; i++) {
    const lesson = getLesson(handsOnIds[i]);
    if (!lesson || lesson.grades.indexOf(node.grade) === -1) continue;
    todo.push({
      kind: 'hands-on',
      href: `/learn/hands-on/${lesson.id}`,
      icon: 'pencil-pad',
      title: `Hands-on: ${lesson.title}`,
      sub: lesson.blurb,
    });
  }

  // ── Do: concept trainer ──
  if (content.conceptTrainerSlug) {
    for (let i = 0; i < CONCEPT_TRAINERS.length; i++) {
      if (CONCEPT_TRAINERS[i].slug !== content.conceptTrainerSlug) continue;
      if (!gradeInRange(CONCEPT_TRAINERS[i].gradeRange, node.grade)) break;
      todo.push({
        kind: 'trainer',
        href: `/learn/concept-trainer/${CONCEPT_TRAINERS[i].slug}`,
        icon: 'target',
        title: `Concept trainer: ${CONCEPT_TRAINERS[i].title}`,
        sub: 'Think it through in three steps',
      });
      break;
    }
  }

  // ── Do: skill drill ──
  if (content.drillTopicId && content.drillLevelId) {
    const level = content.drillLevelId.replace(/^L/, '');
    todo.push({
      kind: 'drill',
      href: `/practice/skill-drill/${content.drillTopicId}/${content.drillLevelId}`,
      icon: 'rocket',
      title: `Skill drill · Level ${level}`,
      sub: 'Short, quick questions on one skill at a time',
    });
  }

  // ── Do: flashcards ──
  for (let i = 0; i < flashcardDecks.length; i++) {
    const deck = getFlashcardsByTopic(node.grade, flashcardDecks[i]);
    if (deck.length === 0) continue;
    todo.push({
      kind: 'flashcards',
      href: `/flashcards/session?deck=${encodeURIComponent(flashcardDecks[i])}&mode=classic&grade=${node.grade}`,
      icon: 'cards',
      title: `Flashcards: ${deck[0].topicName}`,
      sub: 'Quick cards to flip and remember',
    });
  }

  // ── Do: tricks ──
  const strategyIds = content.strategyIds || [];
  for (let i = 0; i < strategyIds.length; i++) {
    for (let k = 0; k < STRATEGIES.length; k++) {
      if (STRATEGIES[k].id !== strategyIds[i]) continue;
      // The tricks page lists only the tricks made for the child's grade.
      if (!gradeInRange(STRATEGIES[k].gradeRange, node.grade)) break;
      todo.push({
        kind: 'trick',
        href: `/learn/strategies?open=${encodeURIComponent(STRATEGIES[k].id)}`,
        icon: 'lightbulb',
        title: `Trick: ${STRATEGIES[k].name}`,
        sub: STRATEGIES[k].description || 'A neat trick that makes this topic feel easier',
      });
      break;
    }
  }

  return { watch, do: todo };
}
