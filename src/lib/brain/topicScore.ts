// One score for "how valuable is practising this topic next", used by every
// topic Home recommends: the hero's fallback, the "Then" rows, today's plan, the
// spaced-review nudge, and tie-breaks inside the next-action rules.
//
// Pure and deterministic: no database, no clock of its own, no model. It reads
// only numbers already stored or counted from the child's answers, and it never
// changes grading, XP or how mastery is worked out.
//
// ── The score ────────────────────────────────────────────────────────────────
//
//   score = (0.45 x exam + 0.40 x need + 0.15 x decay) x readiness + focus
//
//   exam       the topic's IPM weight (src/lib/brain/examWeight.ts) divided by the
//              heaviest topic's in the grade, so 0-1
//   need       a topic never tried: NEW_TOPIC_NEED (0.5, "half known")
//              otherwise 0.6 x share missed overall + 0.4 x share missed in the
//              last RECENT_N (5) answers. Both shares are smoothed with
//              PRIOR_ANSWERS (2) imaginary answers at 50%, so one answer is never
//              read as 0% or 100%
//   decay      whole India-time days since the topic was last practised, over
//              DECAY_FULL_DAYS (30), at most 1; 0 for a topic never tried
//   readiness  READINESS_DAMP (0.35) for a foundation topic never tried when the
//              child is already Strong (75%+ over 5+ answers, the Progress page's
//              band) on a topic that builds on it (src/data/topicFoundations.ts);
//              1 otherwise
//   focus      FOCUS_BONUS (0.05) when the child picked the topic as a focus on
//              Profile, else 0
//
// Order: exam topics before extra-practice topics; then score; ties on exam
// weight, then node id, so the same data always gives the same order.
//
// Every scored topic carries a short reason built from the same numbers, so the
// words are true by construction ("Last practised 9 days ago."). Reasons never
// cite past papers, paper counts or years; rows in one list are given different
// wordings with withDistinctReasons so none repeats word for word.

import { masteryBand } from '@/lib/masteryBand';
import { istDayNumber, nodeIdForQuestion } from '@/lib/sharedUtils';
import { topicFamily } from '@/data/topicColors';
import { FOUNDATION_FOR } from '@/data/topicFoundations';
import type { TopicNode } from '@/data/topicTree';
import { examWeightRow, papersInGrade } from './examWeight';
import { REVIEW_NUDGE_DAYS } from './rules';

// ── Weights and thresholds ───────────────────────────────────────────────────

export const SCORE_WEIGHTS = { exam: 0.45, need: 0.4, decay: 0.15 } as const;
export const NEW_TOPIC_NEED = 0.5;
export const PRIOR_ANSWERS = 2;
export const RECENT_N = 5;
export const DECAY_FULL_DAYS = 30;
export const READINESS_DAMP = 0.35;
export const FOCUS_BONUS = 0.05;
/** "Strong" on Progress: 75%+ right over at least this many answers. */
export const STRONG_MIN_ANSWERS = 5;
export const STRONG_MIN_ACCURACY = 0.75;
/** A reason says "Last practised N days ago" from this many days. */
export const STALE_DAYS = 7;
/** Most rows of one topic family in one list (hero included). */
export const FAMILY_CAP = 2;
/** A reason calls the topic a big exam topic when it is in at least this share of the filed papers. */
export const PAPERS_SHARE_TO_MENTION = 0.7;

// ── Types ────────────────────────────────────────────────────────────────────

/** What is known about one topic-tree node. */
export interface TopicFacts {
  nodeId: string;
  name: string;
  /** Extra-practice topic (not a chapter of the real paper). */
  extra: boolean;
  /** IPM weight, 0-1 (examWeight.ts). */
  weight: number;
  /** Answers counted (the same window the Progress page shows). */
  attempts: number;
  /** 0-1 over those answers. */
  accuracy: number;
  /** Whole India-time days since the latest answer; null when never practised. */
  daysSince: number | null;
  /** The latest answers, newest first, at most RECENT_N (true = right). */
  recent: boolean[];
  /** ISO time of the latest answer, when known. */
  lastAt?: string;
  /** The child picked this topic as a focus (Profile). */
  focus?: boolean;
}

export type TopicState = 'new' | 'practising' | 'strong';

export interface ScoredTopic {
  nodeId: string;
  name: string;
  score: number;
  state: TopicState;
  weight: number;
  /** The score's parts, kept for tests and the report. */
  exam: number;
  need: number;
  decay: number;
  readiness: number;
  /** A topic that builds on this one and is already Strong (why readiness is damped). */
  heldBackBy: string | null;
  focus: boolean;
  extra: boolean;
  attempts: number;
  accuracy: number;
  daysSince: number | null;
  recentCount: number;
  recentMisses: number;
  /** One sentence, built from the numbers above. */
  reason: string;
}

// ── Facts from answers ───────────────────────────────────────────────────────

export interface AnswerLite {
  isCorrect: boolean;
  createdAt: Date | string;
  question: { topicId: string; subTopic: string | null; nodeId?: string | null };
}

/** Whole India-time days between two moments (0 on the same India day). */
export function istDaysBetween(earlier: Date | string | number, now: Date | string | number): number {
  return Math.max(0, istDayNumber(now) - istDayNumber(earlier));
}

/**
 * Facts for each node from the child's answers, newest first. Weights come from
 * examWeight.ts. Days are India-time calendar days.
 */
export function topicFactsFromAnswers(
  nodes: readonly TopicNode[],
  answers: readonly AnswerLite[],
  now: Date,
): TopicFacts[] {
  // Each answer counts under exactly one node (its question's own node first).
  const nodeOf = answers.map((a) => nodeIdForQuestion(a.question, nodes));
  return nodes.map((node) => {
    let attempts = 0;
    let correct = 0;
    let latest: Date | string | null = null;
    const recent: boolean[] = [];
    for (let i = 0; i < answers.length; i++) {
      const a = answers[i];
      if (nodeOf[i] !== node.id) continue;
      attempts += 1;
      if (a.isCorrect) correct += 1;
      if (latest === null) latest = a.createdAt;
      if (recent.length < RECENT_N) recent.push(a.isCorrect);
    }
    const row = examWeightRow(node.id);
    const facts: TopicFacts = {
      nodeId: node.id,
      name: node.name,
      extra: node.extra === true,
      weight: row ? row.weight : 0,
      attempts,
      accuracy: attempts > 0 ? correct / attempts : 0,
      daysSince: latest === null ? null : istDaysBetween(latest, now),
      recent,
    };
    if (latest !== null) facts.lastAt = new Date(latest).toISOString();
    return facts;
  });
}

// ── Scoring ──────────────────────────────────────────────────────────────────

function isStrong(f: TopicFacts): boolean {
  const id = masteryBand(Math.round(f.accuracy * 100), f.attempts).id;
  return f.attempts >= STRONG_MIN_ANSWERS && (id === 'strong' || id === 'mastered');
}

/** misses / answers, with PRIOR_ANSWERS imaginary answers at 50% added. */
function smoothedShare(misses: number, answers: number): number {
  return (misses + PRIOR_ANSWERS * 0.5) / (answers + PRIOR_ANSWERS);
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** "today", "yesterday" or "N days ago". */
export function daysAgo(days: number): string {
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

// The words for "this is an important exam topic". Never name past papers, a
// count of papers or years: the app has no rights to the papers themselves, so
// the reason only says the topic matters in IPM-style exams. Equivalent lines,
// so rows in one list do not repeat word for word (see withDistinctReasons).
export const EXAM_TOPIC_LINES = [
  'it is a big topic in IPM-style exams',
  'it comes up often in IPM-style exams',
  'it is a key topic for IPM-style exams',
  'IPM-style exams often test it',
] as const;

// "New for you" when there is no exam line to vary instead.
export const NEW_TOPIC_LEADS = [
  'new for you',
  'you have not tried this one yet',
  'a fresh topic to start',
  'something new to try',
] as const;

/** How many wordings withDistinctReasons can choose between. */
export const REASON_VARIANTS = EXAM_TOPIC_LINES.length;

/**
 * True when the topic is in at least PAPERS_SHARE_TO_MENTION of the grade's
 * filed papers: then the reason says it is a big exam topic. The papers are
 * only counted here; the words never mention them.
 */
export function isBigExamTopic(nodeId: string): boolean {
  const row = examWeightRow(nodeId);
  if (!row || row.papers <= 0) return false;
  let grade = 0;
  // The node id starts with "grN_".
  const m = /^gr(\d+)_/.exec(nodeId);
  if (m) grade = parseInt(m[1], 10);
  const total = papersInGrade(grade);
  return total > 0 && row.papers / total >= PAPERS_SHARE_TO_MENTION;
}

function sentence(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1) + '.';
}

function pick<T>(list: readonly T[], variant: number): T {
  const i = Math.abs(Math.floor(variant)) % list.length;
  return list[i];
}

/**
 * The reason line for a scored topic. Every number in it is one of the topic's own.
 * `variant` picks one of the equivalent wordings (0 is the usual one).
 */
export function topicReason(t: Pick<ScoredTopic,
  'nodeId' | 'state' | 'attempts' | 'accuracy' | 'daysSince' | 'recentCount' | 'recentMisses' | 'focus'>,
  variant = 0): string {
  const exam = isBigExamTopic(t.nodeId) ? pick(EXAM_TOPIC_LINES, variant) : null;
  let lead: string;
  if (t.state === 'new') {
    // With an exam line, that is the part that varies.
    lead = exam ? NEW_TOPIC_LEADS[0] : pick(NEW_TOPIC_LEADS, variant);
  } else if (t.recentCount >= 3 && t.recentMisses >= 2) {
    lead = `${t.recentMisses} of your last ${t.recentCount} answers were tricky`;
  } else if (t.daysSince !== null && t.daysSince >= STALE_DAYS) {
    lead = t.state === 'strong'
      ? `you were strong here, last practised ${daysAgo(t.daysSince)}`
      : `last practised ${daysAgo(t.daysSince)}`;
  } else if (t.focus) {
    lead = 'you picked this as a focus topic';
  } else {
    lead = `${Math.round(t.accuracy * t.attempts)} of your ${t.attempts} answers right so far`;
  }
  return sentence(exam ? `${lead}, and ${exam}` : lead);
}

/**
 * The same rows with no reason repeated word for word in one list. A row whose
 * reason is already in the list (or in `alreadyShown`, the reasons of rows
 * above it) gets another of the equivalent wordings, chosen by its position in
 * the list and moving on to the next wording while that one is taken too.
 * Deterministic: the same rows always get the same words, no randomness and no
 * model. When every wording is taken, the row gets the one its position picks;
 * a reason with nothing to vary (no exam line, not new) stays as it is.
 */
export function withDistinctReasons<T extends ScoredTopic>(rows: readonly T[], alreadyShown: readonly string[] = []): T[] {
  const seen: Record<string, boolean> = {};
  for (const r of alreadyShown) seen[r] = true;
  return rows.map((t, i) => {
    let reason = t.reason;
    if (seen[reason]) {
      const position = alreadyShown.length + i;
      reason = topicReason(t, position);
      for (let k = 0; k < REASON_VARIANTS; k++) {
        const r = topicReason(t, position + k);
        if (!seen[r]) { reason = r; break; }
      }
    }
    seen[reason] = true;
    return reason === t.reason ? t : { ...t, reason };
  });
}

/** Score every topic; best first (exam topics before extra ones). */
export function scoreTopics(facts: readonly TopicFacts[]): ScoredTopic[] {
  let maxWeight = 0;
  for (const f of facts) if (!f.extra && f.weight > maxWeight) maxWeight = f.weight;

  const byId: Record<string, TopicFacts> = {};
  for (const f of facts) byId[f.nodeId] = f;

  const scored = facts.map((f): ScoredTopic => {
    const started = f.attempts > 0;
    const exam = !f.extra && maxWeight > 0 ? clamp01(f.weight / maxWeight) : 0;

    let need = NEW_TOPIC_NEED;
    let recentMisses = 0;
    if (started) {
      const acc = clamp01(f.accuracy);
      const overall = smoothedShare(f.attempts * (1 - acc), f.attempts);
      for (const ok of f.recent) if (!ok) recentMisses += 1;
      const lately = f.recent.length > 0 ? smoothedShare(recentMisses, f.recent.length) : overall;
      need = 0.6 * overall + 0.4 * lately;
    }

    const decay = started && f.daysSince !== null ? Math.min(f.daysSince, DECAY_FULL_DAYS) / DECAY_FULL_DAYS : 0;

    let readiness = 1;
    let heldBackBy: string | null = null;
    if (!started) {
      const builders = FOUNDATION_FOR[f.nodeId] || [];
      for (const id of builders) {
        const b = byId[id];
        if (b && isStrong(b)) { heldBackBy = id; readiness = READINESS_DAMP; break; }
      }
    }

    const state: TopicState = !started ? 'new' : isStrong(f) ? 'strong' : 'practising';
    const focus = f.focus === true;
    const score = (SCORE_WEIGHTS.exam * exam + SCORE_WEIGHTS.need * need + SCORE_WEIGHTS.decay * decay) * readiness
      + (focus ? FOCUS_BONUS : 0);
    const t: ScoredTopic = {
      nodeId: f.nodeId,
      name: f.name,
      score,
      state,
      weight: f.weight,
      exam,
      need,
      decay,
      readiness,
      heldBackBy,
      focus,
      extra: f.extra,
      attempts: f.attempts,
      accuracy: f.accuracy,
      daysSince: started ? f.daysSince : null,
      recentCount: f.recent.length,
      recentMisses,
      reason: '',
    };
    t.reason = topicReason(t);
    return t;
  });

  return scored.sort(compareScored);
}

/** Exam before extra; higher score; heavier weight; node id. Scores within 1e-9 tie. */
export function compareScored(a: ScoredTopic, b: ScoredTopic): number {
  if (a.extra !== b.extra) return a.extra ? 1 : -1;
  if (Math.abs(a.score - b.score) > 1e-9) return b.score - a.score;
  if (a.weight !== b.weight) return b.weight - a.weight;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

// ── Choosing rows ────────────────────────────────────────────────────────────

export interface PickOptions {
  /** Node ids already on screen (the hero's, earlier rows'). */
  exclude?: readonly string[];
  /** Node ids already on screen whose families count towards the cap. */
  alreadyShown?: readonly string[];
  familyCap?: number;
}

/**
 * Up to `count` topics in score order, skipping any already on screen and,
 * while others are left, any whose family already has FAMILY_CAP rows.
 */
export function pickTopics(scored: readonly ScoredTopic[], count: number, opts: PickOptions = {}): ScoredTopic[] {
  const cap = opts.familyCap ?? FAMILY_CAP;
  const exclude: Record<string, boolean> = {};
  for (const id of opts.exclude || []) exclude[id] = true;
  const families: Record<string, number> = {};
  for (const id of opts.alreadyShown || opts.exclude || []) {
    const fam = topicFamily(id);
    families[fam] = (families[fam] || 0) + 1;
  }

  const out: ScoredTopic[] = [];
  const skipped: ScoredTopic[] = [];
  for (const t of scored) {
    if (out.length >= count) break;
    if (exclude[t.nodeId]) continue;
    const fam = topicFamily(t.nodeId);
    if ((families[fam] || 0) >= cap) { skipped.push(t); continue; }
    families[fam] = (families[fam] || 0) + 1;
    out.push(t);
  }
  // Not enough variety to fill the list: the best of the rest, in score order.
  for (let i = 0; i < skipped.length && out.length < count; i++) out.push(skipped[i]);
  return out.sort(compareScored);
}

/**
 * Topics for the spaced-review nudge: exam topics practised before and last
 * practised REVIEW_NUDGE_DAYS (14) or more India-time days ago, best score first.
 */
export function pickReviewTopics(scored: readonly ScoredTopic[], count = 2): ScoredTopic[] {
  const out: ScoredTopic[] = [];
  for (const t of scored) {
    if (out.length >= count) break;
    if (t.extra || t.state === 'new' || t.daysSince === null) continue;
    if (t.daysSince < REVIEW_NUDGE_DAYS) continue;
    out.push(t);
  }
  return out;
}
