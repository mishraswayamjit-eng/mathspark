import { beforeEach, describe, expect, it, vi } from 'vitest';

// Two defects found in a signed-in play-through of the parent's report:
//  A. One answer counted under two topics. "Basic fraction addition" is filed
//     under Fractions (its `nodeId`), but its label also holds "addition", the
//     key of Addition & Subtraction, so it was counted there too.
//  B. The topic rows were read from the Brain Engine's stored analytics, which
//     only Home recomputes: a parent saw "Not started yet" for a topic the child
//     had just practised.

vi.mock('@/lib/db', () => import('@/lib/__mocks__/db'));
vi.mock('@/lib/topicCache', () => ({
  getTopicsCached: vi.fn().mockResolvedValue([{ id: 'grade5', name: 'Grade 5 — IPM Practice', grade: 5 }]),
}));
vi.mock('@/lib/student/streakData', () => ({ loadStreakAttempts: vi.fn().mockResolvedValue([]) }));

import { prisma } from '@/lib/__mocks__/db';
import { nodeIdForQuestion } from '@/lib/sharedUtils';
import { getTopicsForGrade } from '@/data/topicTree';
import { computeTopicMastery, type GradeAnswer } from '@/lib/brain/engine';
import { topicFactsFromAnswers } from '@/lib/brain/topicScore';
import { buildNudges, findAccuracyDropNodeIds } from '@/lib/brain/rules';
import { countAnswersByNode, nodeTopicRows } from '@/lib/student/nodeTopics';
import { loadParentReport } from '@/lib/parentReport/loadReport';

const NOW = new Date('2026-12-31T06:30:00.000Z');
const GRADE5 = getTopicsForGrade(5);

/** The question from the play-through (data/bank/grade5/gr5_fractions.json). */
const FRACTION_ADDITION = { topicId: 'grade5', subTopic: 'Grade 5 — Basic fraction addition', nodeId: 'gr5_fractions' };

/** Sia's 12 answers: 6 Fractions (one of them the question above) and 6 Decimals, 9 right. */
function siaAnswers(): GradeAnswer[] {
  const out: GradeAnswer[] = [];
  for (let i = 0; i < 6; i++) {
    out.push({
      questionId: i === 0 ? 'EXT_G5_WS_B7_018' : `FR_${i}`,
      isCorrect: i !== 5, // 5 of 6 right
      timeTakenMs: 20_000,
      createdAt: new Date(NOW.getTime() - (i + 1) * 60_000),
      question: i === 0 ? FRACTION_ADDITION : { topicId: 'grade5', subTopic: 'Grade 5 — Fractions', nodeId: 'gr5_fractions' },
    });
  }
  for (let i = 0; i < 6; i++) {
    out.push({
      questionId: `DE_${i}`,
      isCorrect: i < 4, // 4 of 6 right
      timeTakenMs: 20_000,
      createdAt: new Date(NOW.getTime() - (i + 10) * 60_000),
      question: { topicId: 'grade5', subTopic: 'Grade 5 — Decimals', nodeId: 'gr5_decimals' },
    });
  }
  return out;
}

describe('A. every answer counts under exactly one topic', () => {
  it("the question's own node wins over a label that matches another topic", () => {
    expect(nodeIdForQuestion(FRACTION_ADDITION, GRADE5)).toBe('gr5_fractions');
    // Without a node the label decides, and still only one topic takes it.
    expect(nodeIdForQuestion({ ...FRACTION_ADDITION, nodeId: null }, GRADE5)).toBe('gr5_operations1');
    // A node that is not a topic of this grade falls back to the label.
    expect(nodeIdForQuestion({ ...FRACTION_ADDITION, nodeId: 'gr4_fractions' }, GRADE5)).toBe('gr5_operations1');
  });

  it('Brain Engine mastery: Addition & Subtraction stays empty and the topics add up to 12', async () => {
    const m = await computeTopicMastery('sia', { grade: 5, examDate: null, focusTopics: '[]' }, siaAnswers());
    const by = (id: string) => m.find((e) => e.topicId === id);
    expect(by('gr5_operations1')?.attemptsCount).toBe(0);
    expect(by('gr5_fractions')?.attemptsCount).toBe(6);
    expect(by('gr5_decimals')?.attemptsCount).toBe(6);
    expect(m.reduce((s, e) => s + e.attemptsCount, 0)).toBe(12);
  });

  it('Home never says "You\'ve made a start on Addition & Subtraction"', async () => {
    const masteries = await computeTopicMastery('sia', { grade: 5, examDate: null, focusTopics: '[]' }, siaAnswers());
    const nudges = buildNudges({
      now: NOW,
      masteries,
      topPriorityNodeId: null,
      streakToday: 1,
      streakBeforeToday: 0,
      accuracyDropNodeIds: [],
      daysUntilExam: null,
      daysSinceMock: 0,
    });
    expect(nudges.some((n) => n.topicId === 'gr5_operations1')).toBe(false);
    expect(nudges.map((n) => n.message).join(' ')).not.toContain('Addition & Subtraction');
  });

  it('the topic facts and the accuracy-drop rule count it once too', () => {
    const facts = topicFactsFromAnswers(GRADE5, siaAnswers(), NOW);
    expect(facts.find((f) => f.nodeId === 'gr5_operations1')?.attempts).toBe(0);
    expect(facts.reduce((s, f) => s + f.attempts, 0)).toBe(12);
    // Five "addition" answers last week and five this week, all filed under Fractions:
    // Addition & Subtraction has no answers of its own, so it cannot "drop".
    const week = (days: number, isCorrect: boolean) => ({
      isCorrect, createdAt: new Date(NOW.getTime() - days * 86_400_000), question: FRACTION_ADDITION,
    });
    const attempts = [1, 2, 3, 4, 5].map((d) => week(d, false)).concat([8, 9, 10, 11, 12].map((d) => week(d, true)));
    expect(findAccuracyDropNodeIds(GRADE5, attempts, NOW)).toEqual(['gr5_fractions']);
  });

  it('counted rows: one topic per answer, and they add up to the overall', () => {
    const counts = countAnswersByNode(
      siaAnswers().map((a) => ({ question: a.question, attempted: 1, correct: a.isCorrect ? 1 : 0 })),
      5,
    );
    expect(counts.overall).toEqual({ attempted: 12, correct: 9 });
    expect(counts.byNode).toEqual({
      gr5_fractions: { attempted: 6, correct: 5 },
      gr5_decimals: { attempted: 6, correct: 4 },
    });
    const rows = nodeTopicRows(null, 5, counts) ?? [];
    expect(rows.filter((r) => r.attempted > 0).map((r) => r.id)).toEqual(['gr5_fractions', 'gr5_decimals']);
  });
});

// ── The report loader, on the shared database mock ──────────────────────────

/** Attempt rows grouped by question and right/wrong, as prisma.attempt.groupBy returns them. */
function grouped(answers: Array<{ questionId: string; isCorrect: boolean }>) {
  const by: Record<string, { questionId: string; isCorrect: boolean; _count: { _all: number } }> = {};
  answers.forEach((a) => {
    const key = `${a.questionId}|${a.isCorrect}`;
    if (!by[key]) by[key] = { questionId: a.questionId, isCorrect: a.isCorrect, _count: { _all: 0 } };
    by[key]._count._all += 1;
  });
  return Object.values(by);
}

function questionRows(answers: GradeAnswer[]) {
  const seen: Record<string, boolean> = {};
  return answers
    .filter((a) => (seen[a.questionId] ? false : (seen[a.questionId] = true)))
    .map((a) => ({ id: a.questionId, ...a.question }));
}

function mockChild(answers: GradeAnswer[], progressRow: { attempted: number; correct: number } | null) {
  prisma.student.findUnique.mockResolvedValue({ name: 'sia', grade: 5 });
  prisma.progress.findMany.mockResolvedValue(progressRow ? [{ topicId: 'grade5', ...progressRow }] : []);
  // Never recomputed: the child has not opened Home since answering.
  prisma.studentAnalytics.findUnique.mockResolvedValue(null);
  prisma.attempt.groupBy.mockResolvedValue(grouped(answers));
  prisma.question.findMany.mockResolvedValue(questionRows(answers));
  prisma.attempt.count.mockResolvedValue(answers.filter((a) => a.isCorrect).length);
  prisma.attempt.findMany.mockResolvedValue([]);
  prisma.mockTest.findMany.mockResolvedValue([]);
  prisma.mockTest.count.mockResolvedValue(0);
  prisma.contentView.findMany.mockResolvedValue([]);
  prisma.lessonProgress.findMany.mockResolvedValue([]);
  prisma.flashcardSession.findMany.mockResolvedValue([]);
}

const topicRow = (report: Awaited<ReturnType<typeof loadParentReport>>, id: string) =>
  report?.families.flatMap((f) => f.started).find((t) => t.id === id);

describe('B. the report is right without the child opening Home', () => {
  beforeEach(() => vi.clearAllMocks());

  it('a new child with 3 Decimals answers: started 1, Decimals 3 of 3', async () => {
    const answers = siaAnswers().filter((a) => a.question.nodeId === 'gr5_decimals').slice(0, 3);
    answers.forEach((a) => { a.isCorrect = true; });
    mockChild(answers, { attempted: 3, correct: 3 });

    const report = await loadParentReport('kid-new', NOW);
    expect(report?.overall).toEqual({ attempted: 3, correct: 3, pct: 100 });
    expect(report?.stats.started).toBe(1);
    expect(topicRow(report, 'gr5_decimals')).toMatchObject({ attempted: 3, correct: 3 });
    const decimals = report?.families.find((f) => f.started.some((t) => t.id === 'gr5_decimals'));
    expect(decimals?.notStarted).not.toContain('Decimal Fractions');
  });

  it("Sia's report: no Addition & Subtraction row, topics add up to 9 of 12", async () => {
    mockChild(siaAnswers(), { attempted: 12, correct: 9 });

    const report = await loadParentReport('sia', NOW);
    expect(report?.overall).toEqual({ attempted: 12, correct: 9, pct: 75 });
    expect(report?.stats.started).toBe(2);
    expect(topicRow(report, 'gr5_operations1')).toBeUndefined();
    const started = report?.families.flatMap((f) => f.started) ?? [];
    expect(started.reduce((s, t) => s + t.attempted, 0)).toBe(12);
    expect(started.reduce((s, t) => s + t.correct, 0)).toBe(9);
    // Counted from the answers: the stored analytics are not read at all.
    expect(prisma.studentAnalytics.findUnique).not.toHaveBeenCalled();
  });
});
