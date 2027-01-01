import { existsSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { buildTopicGroups, type TopicLink } from '@/app/(app)/topic/[nodeId]/topicContent';
import { TOPIC_CONTENT_MAP } from '@/data/topicContentMap';
import { getTopicsForGrade } from '@/data/topicTree';
import { LESSON_TOPICS } from '@/data/lessonTopics';
import { CONCEPT_TRAINERS } from '@/data/conceptTrainers';
import { getFlashcardsByTopic } from '@/data/flashcardData';
import { getLesson } from '@/lib/handsOn/partition';
import { drillSessionsForGrade, lowestDrillLevelForGrade, type DrillData } from '@/lib/drillBand';
import { gradeInRange } from '@/lib/sharedUtils';

/**
 * Every link a topic page offers opens something that is there for the child's
 * grade. Grades 4 and 5 are mapped by hand (src/data/topicContentMap.ts), so
 * every row kind is checked for them; the solved-examples row is checked for
 * every grade.
 */

const ROOT = process.cwd();
function json<T>(...parts: string[]): T {
  return JSON.parse(readFileSync(path.join(ROOT, ...parts), 'utf8')) as T;
}

const DRILLS = json<DrillData>('data', 'skill-drills.json');
const EXAMPLES = json<{ examples: Array<{ topic: string; grade: number }> }>('data', 'worked-examples.json').examples;
const STORIES = json<{ stories: Array<{ title: string; gradeRange: number[] }> }>('data', 'math-stories.json').stories;
const STRATEGIES = json<{ strategies: Array<{ id: string; gradeRange: number[] }> }>('data', 'strategy-bank.json').strategies;

function query(href: string): URLSearchParams {
  return new URLSearchParams(href.split('?')[1] || '');
}

/** Why a link would open nothing for a `grade` child, or null when it opens something. */
function problem(link: TopicLink, grade: number): string | null {
  const href = link.href;
  switch (link.kind) {
    case 'lesson': {
      const slug = href.replace('/learn/lessons/', '');
      const meta = LESSON_TOPICS.find((t) => t.id === slug);
      if (!meta) return 'no such lesson';
      if (!gradeInRange(meta.gradeRange, grade)) return 'lesson not made for this grade';
      const file = path.join(ROOT, 'data', 'lessons', `${slug}.json`);
      if (!existsSync(file)) return 'lesson file missing';
      const data = JSON.parse(readFileSync(file, 'utf8')) as { levels?: unknown[] };
      return (data.levels || []).length > 0 ? null : 'lesson has no levels';
    }
    case 'examples': {
      const q = query(href);
      const topic = q.get('topic');
      const g = Number(q.get('grade'));
      if (g !== grade) return 'examples link for another grade';
      return EXAMPLES.some((e) => e.topic === topic && e.grade === g) ? null : 'no examples for this topic and grade';
    }
    case 'stories': {
      const shown = link.sub.replace(/^Look for: /, '').replace(/ and \d+ more$/, '').split(', ');
      for (const title of shown) {
        const story = STORIES.find((s) => s.title === title);
        if (!story) return `no story called ${title}`;
        if (!gradeInRange(story.gradeRange, grade)) return `story ${title} is not listed for this grade`;
      }
      return href === '/learn/stories' ? null : 'stories link goes elsewhere';
    }
    case 'hands-on': {
      const lesson = getLesson(href.replace('/learn/hands-on/', ''));
      if (!lesson) return 'no such hands-on lesson';
      return lesson.grades.indexOf(grade) !== -1 ? null : 'hands-on lesson not made for this grade';
    }
    case 'trainer': {
      const slug = href.replace('/learn/concept-trainer/', '');
      const trainer = CONCEPT_TRAINERS.find((t) => t.slug === slug);
      if (!trainer) return 'no such trainer';
      if (!gradeInRange(trainer.gradeRange, grade)) return 'trainer not made for this grade';
      return existsSync(path.join(ROOT, 'data', 'concept-trainers', `${slug}.json`)) ? null : 'trainer file missing';
    }
    case 'drill': {
      const [topicId, levelId] = href.replace('/practice/skill-drill/', '').split('/');
      if (drillSessionsForGrade(DRILLS, topicId, levelId, grade).length === 0) return 'drill level has no session for this grade';
      // The linked level must be the lowest one shown, the one that is always open.
      return lowestDrillLevelForGrade(DRILLS, topicId, grade) === levelId ? null : 'drill level is not the lowest level shown';
    }
    case 'flashcards': {
      const q = query(href);
      if (Number(q.get('grade')) !== grade) return 'flashcards link for another grade';
      return getFlashcardsByTopic(grade, q.get('deck') || '').length > 0 ? null : 'empty flashcard deck';
    }
    case 'trick': {
      const id = query(href).get('open');
      const s = STRATEGIES.find((x) => x.id === id);
      if (!s) return 'no such trick';
      return gradeInRange(s.gradeRange, grade) ? null : 'trick not listed for this grade';
    }
    case 'living':
      // Watch it move rows come from the Living Maths boards and are checked by their own tests.
      return null;
    default:
      return `unknown row kind ${link.kind}`;
  }
}

describe.each([4, 5])('Grade %i topic pages', (grade) => {
  const nodes = getTopicsForGrade(grade);

  it('every node has an entry in the topic content map', () => {
    const missing = nodes.filter((n) => !Object.prototype.hasOwnProperty.call(TOPIC_CONTENT_MAP, n.id)).map((n) => n.id);
    // Grade 5: three topics have no content of their own and use the concept map.
    expect(missing).toEqual(grade === 5 ? ['gr5_counting', 'gr5_measurement', 'gr5_mixed'] : []);
  });

  it('every link opens content that is there for the grade', () => {
    const faults: string[] = [];
    for (const node of nodes) {
      const groups = buildTopicGroups(node);
      for (const link of [...groups.watch, ...groups.do]) {
        const why = problem(link, grade);
        if (why) faults.push(`${node.id} ${link.kind} ${link.href}: ${why}`);
      }
    }
    expect(faults).toEqual([]);
  });

  it('every mapped drill is the lowest level the grade is shown, so Home links an open level too', () => {
    for (const node of nodes) {
      const c = TOPIC_CONTENT_MAP[node.id];
      if (!c || !c.drillTopicId) continue;
      expect(c.drillLevelId, node.id).toBe(lowestDrillLevelForGrade(DRILLS, c.drillTopicId, grade));
    }
  });

  it('every mapped piece of content is shown: nothing in the map is dropped for being off-grade', () => {
    for (const node of nodes) {
      const c = TOPIC_CONTENT_MAP[node.id];
      if (!c) continue;
      const links = [...buildTopicGroups(node).watch, ...buildTopicGroups(node).do];
      const count = (kind: string) => links.filter((l) => l.kind === kind).length;
      expect(count('lesson'), node.id).toBe((c.lessonSlug ? 1 : 0) + (c.extraLessonSlugs || []).length);
      expect(count('trick'), node.id).toBe((c.strategyIds || []).length);
      expect(count('hands-on'), node.id).toBe((c.handsOnLessonIds || []).length);
      expect(count('trainer'), node.id).toBe(c.conceptTrainerSlug ? 1 : 0);
      expect(count('drill'), node.id).toBe(c.drillTopicId ? 1 : 0);
      expect(count('flashcards'), node.id).toBe((c.flashcardTopicId ? 1 : 0) + (c.extraFlashcardTopicIds || []).length);
      expect(count('stories'), node.id).toBe((c.storyTopicIds || []).length > 0 ? 1 : 0);
    }
  });
});

describe('solved examples rows, every grade', () => {
  it('appear only when the topic has examples for that grade', () => {
    for (let grade = 2; grade <= 9; grade++) {
      for (const node of getTopicsForGrade(grade)) {
        for (const link of buildTopicGroups(node).watch) {
          if (link.kind !== 'examples') continue;
          expect(problem(link, grade), `${node.id} ${link.href}`).toBeNull();
        }
      }
    }
  });

  it('Grade 4 has no worked examples, so no Grade 4 topic page offers them', () => {
    expect(EXAMPLES.some((e) => e.grade === 4)).toBe(false);
    for (const node of getTopicsForGrade(4)) {
      expect(buildTopicGroups(node).watch.filter((l) => l.kind === 'examples'), node.id).toEqual([]);
    }
  });
});

describe('what a Grade 4 child sees on each topic page', () => {
  it('matches the reviewed list', () => {
    const seen: Record<string, string[]> = {};
    for (const node of getTopicsForGrade(4)) {
      const g = buildTopicGroups(node);
      seen[node.id] = [...g.watch, ...g.do].map((l) => (l.kind === 'stories' ? `${l.title} (${l.sub})` : l.title));
    }
    expect(seen).toMatchInlineSnapshot(`
      {
        "gr4_ages": [
          "Skill drill · Level 1",
        ],
        "gr4_algebra": [
          "Lesson: Algebraic Expressions",
          "Skill drill · Level 1",
          "Flashcards: Algebra & Equations",
        ],
        "gr4_angles": [
          "Lesson: Geometry",
          "A maths story (Look for: Rangoli Symmetry)",
          "Skill drill · Level 1",
          "Flashcards: Angles",
        ],
        "gr4_circle": [
          "Lesson: Area & Perimeter",
          "Flashcards: Circles",
        ],
        "gr4_counting": [
          "A maths story (Look for: Chess Tournament Math)",
        ],
        "gr4_data": [],
        "gr4_decimals": [
          "Lesson: Decimal Fractions",
          "Skill drill · Level 1",
          "Flashcards: Decimals",
        ],
        "gr4_equations": [
          "Lesson: Equations",
          "Skill drill · Level 1",
          "Flashcards: Algebra & Equations",
          "Trick: Back-Substitution",
        ],
        "gr4_factors": [
          "Lesson: Factors & Primes",
          "Lesson: HCF & LCM",
          "Skill drill · Level 1",
          "Flashcards: Factors, HCF, LCM & Primes",
          "Trick: Divisibility by 8: Last 3 Digits",
        ],
        "gr4_fractions": [
          "Lesson: Fractions",
          "A maths story (Look for: Pizza Fractions)",
          "Hands-on: Equal parts",
          "Hands-on: Big parts and small parts",
          "Hands-on: Same amount, different names",
          "Concept trainer: Fraction Sense · Grade 4",
          "Skill drill · Level 1",
          "Flashcards: Fractions",
          "Trick: The Fraction Benchmark",
        ],
        "gr4_numbers": [
          "Lesson: Numbers & Place Value",
          "Skill drill · Level 2",
          "Flashcards: Numbers & Place Value",
          "Flashcards: Roman Numerals",
        ],
        "gr4_operations": [
          "Lesson: BODMAS",
          "Lesson: Multiplication & Division",
          "Lesson: Addition & Subtraction",
          "Skill drill · Level 2",
          "Flashcards: BODMAS",
          "Trick: The Complement Method for Subtraction",
          "Trick: Multiplying by 5: Divide by 2, Multiply by 10",
          "Trick: Multiply by 11 Instantly",
          "Trick: Multiplying by 25: Divide by 4, ×100",
        ],
        "gr4_puzzles": [
          "Flashcards: Magic Squares",
        ],
        "gr4_quads": [
          "Lesson: Geometry",
          "Lesson: Area & Perimeter",
          "Skill drill · Level 1",
          "Flashcards: Quadrilaterals",
        ],
        "gr4_ratio": [
          "A maths story (Look for: Recipe Scaling)",
          "Skill drill · Level 1",
        ],
        "gr4_sequences": [
          "Lesson: Sequences & Series",
          "2 maths stories (Look for: Fibonacci in Flowers, Gauss and 1+2+3+...+100)",
          "Skill drill · Level 1",
          "Flashcards: Sequences & Patterns",
        ],
        "gr4_squares": [
          "Lesson: Squares & Roots",
          "Skill drill · Level 1",
        ],
        "gr4_time": [
          "Lesson: Time & Calendar",
          "Skill drill · Level 2",
          "Flashcards: Time & Calendar",
          "Trick: Calendar Pattern: Odd Days",
        ],
        "gr4_triangles": [
          "Lesson: Geometry",
          "Skill drill · Level 1",
          "Flashcards: Triangles",
        ],
        "gr4_units": [
          "A maths story (Look for: The Rupee's Journey)",
          "Skill drill · Level 2",
          "Flashcards: Measurement",
          "Trick: Check Units Match",
        ],
      }
    `);
  });
});
