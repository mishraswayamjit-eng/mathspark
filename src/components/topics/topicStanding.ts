// Where a child stands in each topic, worked out from what /api/dashboard already
// sends. Pure: no React and no fetch, so it is unit tested and both the topic
// list and the topic page read the very same numbers.
//
// Two kinds of grade:
//   - a grade whose topics each have their own database topic (Grade 4): the
//     numbers come from `topics` (answers tried and answers right);
//   - a keyed grade (Grade 5 and the like), where every topic shares ONE database
//     topic: the numbers come from `nodeTopics`, the Brain Engine's per-topic rows.

import { masteryBand, type MasteryBand, type MasteryBandId } from '@/lib/masteryBand';
import type { RowTone } from '@/components/ui/ListRow';

/** Progress on one database topic, as /api/dashboard reports it. */
export interface TopicProgress {
  mastery: string;
  attempted: number;
  correct: number;
}

/** One row of /api/dashboard `topics`. */
export interface ProgressRow {
  id: string;
  mastery: string;
  attempted: number;
  correct: number;
}

/** One row of /api/dashboard `nodeTopics` (keyed grades only). */
export interface NodeProgressRow {
  id: string;
  attempted: number;
  /** Brain Engine mastery, 0 to 1. */
  mastery: number;
}

/** The part of /api/dashboard the topic screens read. */
export interface DashboardProgressSlice {
  topics?: ProgressRow[] | null;
  nodeTopics?: NodeProgressRow[] | null;
}

/** Everything known about the child's progress, ready to look a topic up in. */
export interface TopicProgressData {
  /** By database topic id ("ch11", "grade5"). */
  byTopicId: Record<string, TopicProgress>;
  /** By topic-tree node id ("gr5_fractions"); null when the child's grade is not keyed. */
  byNodeId: Record<string, { attempted: number; mastery: number }> | null;
}

/** Where the child is in one topic. */
export interface TopicStanding {
  /** Answers counted for this topic. */
  attempted: number;
  /** 0 to 100: how far along the child is. */
  pct: number;
  band: MasteryBand;
}

/** The fields of a topic-tree node this file reads. */
export interface StandingNode {
  id: string;
  dbTopicId: string;
  subTopicKey?: string;
}

function has(map: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(map, key);
}

function clampPct(value: number): number {
  if (!isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** /api/dashboard `topics` → progress keyed by database topic id. */
export function progressByTopicId(topics: ProgressRow[] | null | undefined): Record<string, TopicProgress> {
  const out: Record<string, TopicProgress> = {};
  if (!topics) return out;
  for (let i = 0; i < topics.length; i++) {
    const t = topics[i];
    out[t.id] = { mastery: t.mastery, attempted: t.attempted, correct: t.correct };
  }
  return out;
}

/** The dashboard answer → progress to look topics up in. */
export function toProgressData(slice: DashboardProgressSlice | null | undefined): TopicProgressData {
  const byTopicId = progressByTopicId(slice ? slice.topics : null);
  let byNodeId: TopicProgressData['byNodeId'] = null;
  const rows = slice ? slice.nodeTopics : null;
  if (Array.isArray(rows)) {
    byNodeId = {};
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || typeof row.id !== 'string') continue;
      byNodeId[row.id] = {
        attempted: typeof row.attempted === 'number' && isFinite(row.attempted) ? Math.max(0, row.attempted) : 0,
        mastery: typeof row.mastery === 'number' && isFinite(row.mastery) ? row.mastery : 0,
      };
    }
  }
  return { byTopicId, byNodeId };
}

/**
 * Where the child stands in this topic, or null when that is not known: the
 * progress has not arrived, or it describes a different grade from the topic's.
 */
export function standingFor(node: StandingNode, data: TopicProgressData | null | undefined): TopicStanding | null {
  if (!data) return null;

  if (node.subTopicKey) {
    // A keyed topic: only the per-topic rows can speak for it. The shared
    // database topic's numbers describe the whole grade, so they are not used.
    if (!data.byNodeId) return null;
    const row = has(data.byNodeId, node.id) ? data.byNodeId[node.id] : null;
    const attempted = row ? row.attempted : 0;
    const pct = row && attempted > 0 ? clampPct(row.mastery * 100) : 0;
    return { attempted, pct, band: masteryBand(pct, attempted > 0) };
  }

  const own = has(data.byTopicId, node.dbTopicId) ? data.byTopicId[node.dbTopicId] : null;
  const attempted = own ? Math.max(0, own.attempted) : 0;
  const pct = own && attempted > 0 ? clampPct((own.correct / attempted) * 100) : 0;
  return { attempted, pct, band: masteryBand(pct, attempted > 0) };
}

/** The pill colour for a band (the shared row's tones). */
export function bandTone(id: MasteryBandId): RowTone {
  if (id === 'mastered') return 'success';
  if (id === 'strong') return 'strong';
  if (id === 'getting_there') return 'hint';
  if (id === 'keep_practising') return 'retry';
  return 'neutral';
}

/** What a child reads under a topic's name about how far along they are. */
export function standingLine(standing: TopicStanding): string {
  if (standing.attempted <= 0) return 'Not started yet';
  const answers = standing.attempted === 1 ? '1 answer' : `${standing.attempted} answers`;
  return `${answers} so far`;
}

/**
 * The one topic to do next, from a list in the order it is shown.
 *
 *   1. A topic the child has begun and is not yet strong in: the one furthest
 *      behind (the earliest in the list when two are level). `kind` is "going".
 *   2. Otherwise the first topic not started yet. `kind` is "start".
 *   3. Otherwise (everything is strong or mastered) nothing is picked.
 *
 * A topic whose standing is not known is never picked.
 */
export function pickNextTopic<N extends StandingNode>(
  nodes: N[],
  data: TopicProgressData | null | undefined,
): { node: N; kind: 'going' | 'start' } | null {
  let going: N | null = null;
  let goingPct = Infinity;
  let fresh: N | null = null;
  for (let i = 0; i < nodes.length; i++) {
    const s = standingFor(nodes[i], data);
    if (!s) continue;
    if (s.attempted > 0) {
      if (s.band.id !== 'strong' && s.band.id !== 'mastered' && s.pct < goingPct) {
        going = nodes[i];
        goingPct = s.pct;
      }
    } else if (!fresh) {
      fresh = nodes[i];
    }
  }
  if (going) return { node: going, kind: 'going' };
  if (fresh) return { node: fresh, kind: 'start' };
  return null;
}

/** What the topic page suggests doing next. */
export interface TopicNextStep {
  /** `watch` only when the topic has something to watch. */
  kind: 'watch' | 'practise';
  heading: string;
  button: string;
}

/**
 * The one next step on a topic page. A child who has not begun, or who is
 * finding the topic hard, is pointed at something to watch first (when the
 * topic has it); everyone else practises. Not knowing the standing means practise.
 */
export function nextStepFor(standing: TopicStanding | null, hasWatch: boolean): TopicNextStep {
  const band = standing ? standing.band.id : null;
  if (hasWatch && band === 'not_started') {
    return { kind: 'watch', heading: 'Next step: watch it first', button: 'Watch now' };
  }
  if (hasWatch && band === 'keep_practising') {
    return { kind: 'watch', heading: 'Next step: watch it once more', button: 'Watch now' };
  }
  if (band === 'mastered') {
    return { kind: 'practise', heading: 'You have mastered this! Keep it fresh', button: 'Practise again' };
  }
  if (band === 'strong') {
    return { kind: 'practise', heading: 'Next step: a few more to master it', button: 'Keep practising' };
  }
  if (band === 'getting_there' || band === 'keep_practising') {
    return { kind: 'practise', heading: 'Next step: keep practising', button: 'Keep practising' };
  }
  return { kind: 'practise', heading: 'Next step: have a go', button: 'Start practising' };
}
