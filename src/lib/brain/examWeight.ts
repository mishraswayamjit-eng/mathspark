// How much each topic matters in the real IPM paper, for ranking Home's
// recommendations (src/lib/brain/topicScore.ts). Pure: no database.
//
// Two sources:
//   past papers  the real paper questions filed under each topic in the bank,
//                counted by scripts/bank/build_past_paper_counts.py into
//                src/data/pastPaperCounts.ts (Grade 5: 347 questions, 2016-2025)
//   syllabus     `examWeight` in src/data/topicTree.ts (Grade 5: share of the IPM
//                worksheet pages; Grade 4: hand-set), scaled to add up to 1
//
// weight = 0.7 x past-paper share + 0.3 x syllabus share, when the grade's past
// papers are filed (at least MIN_FILED questions and no more than 10% unfiled:
// Grades 4 and 5 today); otherwise the syllabus share alone. The syllabus part
// keeps a topic the paper folds into a neighbour (Grade 5 Divisibility is filed
// with HCF & LCM, Triangles with Area and Angles) from reading as weight 0.
// Extra-practice topics (topicTree `extra`) always weigh 0.
//
// Owner's tiers: where src/data/examEmphasis.ts lists a grade (Grade 5 today), each
// topic's weight is its tier's level, nudged by the figure above so the data still
// orders topics inside a tier (never across tiers), then scaled to add up to 1.
//
// `examWeight` in topicTree.ts is NOT changed: it also builds the mock-test
// blueprints, and replacing it is an owner decision (design/next-level/ipm-readiness.md,
// decision 2d). This table is used for recommendations only.

import { getTopicsForGrade, TOPIC_TREE } from '@/data/topicTree';
import type { TopicNode } from '@/data/topicTree';
import { PAST_PAPER_COUNTS, PAST_PAPER_GRADES } from '@/data/pastPaperCounts';
import { EXAM_TIERS, TIER_LEVEL } from '@/data/examEmphasis';

/** Share of the weight that comes from the past papers, when they are used. */
export const PAST_PAPER_SHARE = 0.7;
/** Fewest filed past-paper questions before a grade's papers are used. */
export const MIN_FILED = 100;
/** Most unfiled past-paper questions, as a share of the filed ones, before they are not used. */
export const MAX_UNFILED_SHARE = 0.1;

/**
 * How far the figures can move a topic inside its tier: the heaviest topic by the
 * figures gets its tier's level x (1 + this). Smaller than the gap between tiers.
 */
export const TIER_DATA_SPREAD = 0.15;

export interface ExamWeightRow {
  nodeId: string;
  name: string;
  /** Past-paper questions filed under the topic (0 when the grade's papers are not used). */
  pastPaperQuestions: number;
  /** Different papers it appears in. */
  papers: number;
  /** 0-1 share of the grade's filed past-paper questions. */
  pastPaperShare: number;
  /** 0-1 share of the grade's topicTree examWeight. */
  syllabusShare: number;
  /** The weight from the figures alone (past papers and syllabus), before the owner's tiers. */
  dataWeight: number;
  /** The weight Home ranks by, 0-1; the grade's exam topics add up to 1. */
  weight: number;
  /** 1 = the heaviest exam topic of the grade. Extra topics come last. */
  rank: number;
}

/** True when this grade's past papers are filed well enough to weigh topics by. */
export function usesPastPapers(grade: number): boolean {
  const g = PAST_PAPER_GRADES[grade];
  if (!g) return false;
  return g.questions >= MIN_FILED && g.unfiled <= g.questions * MAX_UNFILED_SHARE;
}

/** How many papers the grade's filed questions come from (0 when not used or unknown). */
export function papersInGrade(grade: number): number {
  const g = PAST_PAPER_GRADES[grade];
  return g && usesPastPapers(grade) ? g.years.length : 0;
}

const tableCache: Record<number, ExamWeightRow[]> = {};

/** Every topic of a grade with its weight, heaviest first (ties by node id). */
export function examWeightTable(grade: number): ExamWeightRow[] {
  const cached = tableCache[grade];
  if (cached) return cached;

  const nodes = getTopicsForGrade(grade);
  const exam = nodes.filter((n) => n.extra !== true);
  let syllabusSum = 0;
  for (const n of exam) syllabusSum += Math.max(0, n.examWeight);
  const pyq = usesPastPapers(grade);
  const pyqTotal = pyq ? PAST_PAPER_GRADES[grade].questions : 0;

  const rows: ExamWeightRow[] = nodes.map((n: TopicNode) => {
    const isExam = n.extra !== true;
    const count = PAST_PAPER_COUNTS[n.id];
    const pastPaperQuestions = pyq && count ? count.questions : 0;
    const pastPaperShare = pyqTotal > 0 ? pastPaperQuestions / pyqTotal : 0;
    const syllabusShare = isExam && syllabusSum > 0 ? Math.max(0, n.examWeight) / syllabusSum : 0;
    const weight = !isExam
      ? 0
      : pyq
        ? PAST_PAPER_SHARE * pastPaperShare + (1 - PAST_PAPER_SHARE) * syllabusShare
        : syllabusShare;
    return {
      nodeId: n.id,
      name: n.name,
      pastPaperQuestions,
      papers: pyq && count ? count.papers : 0,
      pastPaperShare,
      syllabusShare,
      dataWeight: weight,
      weight,
      rank: 0,
    };
  });

  // The owner's tiers, where the grade has them.
  const tiers = EXAM_TIERS[grade];
  if (tiers) {
    let top = 0;
    for (const r of rows) if (r.dataWeight > top) top = r.dataWeight;
    let sum = 0;
    for (const r of rows) {
      const tier = tiers[r.nodeId];
      if (r.dataWeight <= 0 || !tier) continue;
      r.weight = TIER_LEVEL[tier] * (1 + TIER_DATA_SPREAD * (top > 0 ? r.dataWeight / top : 0));
      sum += r.weight;
    }
    // A topic the tiers do not list keeps its figure; the listed ones share what is left.
    let unlisted = 0;
    for (const r of rows) if (r.dataWeight > 0 && !tiers[r.nodeId]) unlisted += r.dataWeight;
    if (sum > 0) for (const r of rows) if (r.dataWeight > 0 && tiers[r.nodeId]) r.weight = (r.weight / sum) * (1 - unlisted);
  }

  rows.sort((a, b) => {
    if (a.weight !== b.weight) return b.weight - a.weight;
    return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
  });
  rows.forEach((r, i) => { r.rank = i + 1; });
  tableCache[grade] = rows;
  return rows;
}

/** The weight of one topic-tree node (0 when unknown or extra practice). */
export function examWeightOf(nodeId: string): number {
  const row = examWeightRow(nodeId);
  return row ? row.weight : 0;
}

/** The full row for one node, or null when the id is not in the tree. */
export function examWeightRow(nodeId: string): ExamWeightRow | null {
  let grade: number | null = null;
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    if (TOPIC_TREE[i].id === nodeId) { grade = TOPIC_TREE[i].grade; break; }
  }
  if (grade === null) return null;
  const rows = examWeightTable(grade);
  for (let i = 0; i < rows.length; i++) if (rows[i].nodeId === nodeId) return rows[i];
  return null;
}
