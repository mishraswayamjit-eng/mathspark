// Pure presentation helpers for the Progress screen and the report a child
// shares with a parent: no database, no browser APIs. They only group and label
// numbers that were already worked out on the server.

import { masteryBand } from '@/lib/masteryBand';
import type { MasteryBand, MasteryBandId } from '@/lib/masteryBand';

/** One topic as these screens need it. */
export interface ProgressTopic {
  id: string;
  name: string;
  attempted: number;
  correct: number;
  /** Practice link that opens exactly this topic. */
  href: string;
}

export interface BandedTopic extends ProgressTopic {
  /** Right answers out of 100 (0 when nothing has been tried). */
  pct: number;
}

export interface TopicBandGroup {
  band: MasteryBand;
  topics: BandedTopic[];
}

/** Right answers as a whole percentage; 0 when nothing has been tried. */
export function rightPct(t: { attempted: number; correct: number }): number {
  if (!(t.attempted > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((t.correct / t.attempted) * 100)));
}

/**
 * The topics these screens list, from the dashboard-shaped numbers. A keyed
 * grade (Grade 5 …) keeps all its questions under ONE database topic, so
 * `topics` is a single row for the whole grade; its real topics come as
 * `nodeTopics` (src/lib/student/nodeTopics.ts), each with its own link. Any
 * other grade lists its database topics.
 */
export function progressTopicRows(data: {
  topics?: ReadonlyArray<{ id: string; name: string; attempted: number; correct: number }> | null;
  nodeTopics?: ReadonlyArray<{ id: string; name: string; attempted: number; correct: number; href: string }> | null;
}): ProgressTopic[] {
  const nodeTopics = data.nodeTopics;
  if (Array.isArray(nodeTopics) && nodeTopics.length > 0) {
    return nodeTopics.map((t) => ({
      id: t.id,
      name: t.name,
      attempted: t.attempted,
      correct: t.correct,
      href: t.href,
    }));
  }
  return (data.topics ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    attempted: t.attempted,
    correct: t.correct,
    href: `/practice/${t.id}`,
  }));
}

/**
 * Right answers over every practice answer in the grade's database topics (the
 * Progress table): the "% right" the Progress page and both reports show.
 */
export function overallRight(topics: ReadonlyArray<{ attempted: number; correct: number }>): {
  attempted: number;
  correct: number;
  pct: number;
} {
  let attempted = 0;
  let correct = 0;
  topics.forEach((t) => {
    attempted += t.attempted;
    correct += t.correct;
  });
  return { attempted, correct, pct: attempted > 0 ? Math.round((correct / attempted) * 100) : 0 };
}

/**
 * What a report names as going well and as worth more practice. Going well: at
 * least 5 answers and 80% or more right, best first. Worth more practice: at
 * least 3 answers and under 60% right, lowest first. A topic is never in both.
 */
export function strengthsAndPractice<T extends { attempted: number; correct: number }>(topics: ReadonlyArray<T>): {
  strengths: T[];
  toPractise: T[];
} {
  const attempted = topics.filter((t) => t.attempted > 0);
  return {
    strengths: attempted
      .filter((t) => t.attempted >= 5 && rightPct(t) >= 80)
      .sort((a, b) => rightPct(b) - rightPct(a)),
    toPractise: attempted
      .filter((t) => t.attempted >= 3 && rightPct(t) < 60)
      .sort((a, b) => rightPct(a) - rightPct(b)),
  };
}

// Best first: a child reads what is going well before what needs more practice.
const BAND_ORDER: MasteryBandId[] = ['mastered', 'strong', 'getting_there', 'keep_practising', 'not_started'];

/**
 * Topics sorted into the mastery bands, best band first. A band with no topics
 * is left out. Inside a band the highest score comes first; topics not started
 * keep the order they were given in (the order of the book).
 */
export function groupTopicsByBand(topics: ProgressTopic[]): TopicBandGroup[] {
  const byBand: Partial<Record<MasteryBandId, TopicBandGroup>> = {};
  topics.forEach((t) => {
    const pct = rightPct(t);
    // The count, so a topic is never "Mastered" from a handful of answers (masteryRule.ts).
    const band = masteryBand(pct, Math.max(0, t.attempted));
    let group = byBand[band.id];
    if (!group) {
      group = { band, topics: [] };
      byBand[band.id] = group;
    }
    group.topics.push({ ...t, pct });
  });

  const groups: TopicBandGroup[] = [];
  BAND_ORDER.forEach((id) => {
    const group = byBand[id];
    if (!group) return;
    if (id !== 'not_started') {
      // A stable sort: equal scores stay in the order of the book.
      group.topics = group.topics
        .map((topic, index) => ({ topic, index }))
        .sort((a, b) => (b.topic.pct - a.topic.pct) || (a.index - b.index))
        .map((entry) => entry.topic);
    }
    groups.push(group);
  });
  return groups;
}

/** How many topics sit in one band. */
export function countInBand(groups: TopicBandGroup[], id: MasteryBandId): number {
  for (let i = 0; i < groups.length; i++) {
    if (groups[i].band.id === id) return groups[i].topics.length;
  }
  return 0;
}

export interface ProgressHero {
  /** The big line: "You have mastered 3 of 20 topics". */
  title: string;
  /** One kind line under it. */
  line: string;
  /** 0 to 100, for the ring. */
  pct: number;
}

/** The words at the top of the Progress screen. Never a telling-off, whatever the numbers. */
export function progressHero(mastered: number, started: number, total: number): ProgressHero {
  const safeTotal = Math.max(0, total);
  const m = Math.max(0, Math.min(mastered, safeTotal));
  const pct = safeTotal > 0 ? Math.round((m / safeTotal) * 100) : 0;
  const topicWord = safeTotal === 1 ? 'topic' : 'topics';

  if (started <= 0) {
    return {
      title: 'Your maths journey starts here',
      line: 'Practise a topic and it will show up on this page.',
      pct: 0,
    };
  }
  const title = `You have mastered ${m} of ${safeTotal} ${topicWord}`;
  if (safeTotal > 0 && m >= safeTotal) {
    return { title, line: 'Every single one. That is amazing!', pct: 100 };
  }
  if (m === 0) {
    return {
      title,
      line: started === 1
        ? 'You have started 1 topic. Keep going and your first star is on its way!'
        : `You have started ${started} topics. Keep going and your first star is on its way!`,
      pct,
    };
  }
  return { title, line: 'Great work! A little practice each day adds more stars.', pct };
}

/** The last finished test, as GET /api/dashboard sends it (right answers out of the questions). */
export interface LastTest {
  score: number;
  totalQuestions: number;
}

/**
 * Whether these screens may show the readiness score. Only when the server says
 * so (`examReadinessShown`, from `EXAM_READINESS=on`; see `src/lib/examReadiness.ts`).
 * Anything else, a missing field included, keeps it hidden.
 */
export function showsReadiness(data: { examReadinessShown?: unknown }): boolean {
  return data.examReadinessShown === true;
}

export interface ProgressFact {
  id: 'started' | 'strong' | 'test';
  text: string;
}

/**
 * What stands where the readiness score stood while it is hidden: plain facts
 * already worked out, never a verdict. Topics started out of the grade's topics,
 * topics at Strong or Mastered, and the last finished test (or that there is none yet).
 */
export function progressFacts(groups: TopicBandGroup[], lastTest: LastTest | null | undefined): ProgressFact[] {
  let total = 0;
  groups.forEach((g) => { total += g.topics.length; });
  const started = total - countInBand(groups, 'not_started');
  const strong = countInBand(groups, 'strong') + countInBand(groups, 'mastered');
  const facts: ProgressFact[] = [
    { id: 'started', text: `${started} of ${total} ${total === 1 ? 'topic' : 'topics'} started` },
    { id: 'strong', text: `${strong} ${strong === 1 ? 'topic' : 'topics'} Strong or Mastered` },
  ];
  if (
    lastTest
    && Number.isFinite(lastTest.score) && Number.isFinite(lastTest.totalQuestions)
    && lastTest.totalQuestions > 0 && lastTest.score >= 0
  ) {
    const right = Math.min(Math.round(lastTest.score), lastTest.totalQuestions);
    facts.push({ id: 'test', text: `Last test: ${right} of ${lastTest.totalQuestions} right` });
  } else {
    facts.push({ id: 'test', text: 'No practice test yet' });
  }
  return facts;
}

export interface ReadinessNote {
  emoji: string;
  text: string;
}

/** A kind sentence for the "How ready am I for the exam?" score (0 to 100). */
export function readinessNote(score: number): ReadinessNote {
  if (score >= 90) return { emoji: '🏆', text: 'You are ready. Keep it polished!' };
  if (score >= 75) return { emoji: '💪', text: 'Almost there. A little more practice on a few topics.' };
  if (score >= 60) return { emoji: '🔄', text: 'A good base. Keep practising.' };
  if (score >= 40) return { emoji: '🎯', text: 'Building up. A little every day does it.' };
  return { emoji: '🌱', text: 'Just getting started. A little practice every day makes a big difference.' };
}

/**
 * The readiness score both screens show: mostly right answers, then how many
 * days in a row the child has practised (out of a week), then how many of the
 * grade's topics have been started. 0 until something has been practised.
 * Shown only when `showsReadiness()` allows it (hidden by default until rebuilt).
 */
export function readinessScore(input: {
  rightPct: number;
  streakDays: number;
  topicsStarted: number;
  topicsTotal: number;
}): number {
  if (input.topicsStarted <= 0 || input.topicsTotal <= 0) return 0;
  const consistency = Math.min(100, Math.round((input.streakDays / 7) * 100));
  const coverage = Math.min(100, (input.topicsStarted / input.topicsTotal) * 100);
  return Math.round(input.rightPct * 0.6 + consistency * 0.25 + coverage * 0.15);
}
