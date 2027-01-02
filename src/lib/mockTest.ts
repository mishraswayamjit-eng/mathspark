import { prisma, USABLE_QUESTION_FILTER } from '@/lib/db';
import { isAiTextbookServeEnabled, isAiQuestionsServeEnabled, isEqualSurfacingEnabled } from '@/lib/llm/featureFlags';
import { getTopicsForGrade, extraTopicKeys } from '@/data/topicTree';
import { paperShape } from '@/data/mockPaperShape';
import { shuffle } from '@/lib/shuffle';
import { matchesSubTopicKey } from '@/lib/sharedUtils';
import { parseUnknownArray } from '@/lib/jsonFields';
import { withFixes } from '@/lib/questionFixes';
import { hasWorkedSolution } from '@/lib/workedSolution';
import type { PYQYear } from '@/types';

// ── Config ────────────────────────────────────────────────────────────────────

export const TEST_CONFIG = {
  quick: { totalQuestions: 15, timeLimitMs: 20 * 60 * 1000, easy: 4, medium: 6,  hard: 5  },
  half:  { totalQuestions: 30, timeLimitMs: 40 * 60 * 1000, easy: 8, medium: 12, hard: 10 },
  full:  { totalQuestions: 50, timeLimitMs: 60 * 60 * 1000, easy: 15, medium: 20, hard: 15 },
  ipm:   { totalQuestions: 40, timeLimitMs: 60 * 60 * 1000, easy: 9, medium: 19, hard: 12 },
  pyq:   { totalQuestions: 40, timeLimitMs: 60 * 60 * 1000, easy: 0, medium: 0,  hard: 0  },
} as const;

/**
 * Share of Easy / Medium / Hard questions on a generated test, for the grades
 * where it has been set against the real papers. Other grades keep TEST_CONFIG.
 *
 * The real papers, by the bank's own difficulty labels on their questions:
 *   Grade 4: 8 Easy / 179 Medium / 187 Hard of 374 (2% / 48% / 50%).
 *   Grade 5: 5 / 220 / 122 of 347 (1% / 63% / 35%).
 * The mix below sits close to that, with two differences: a couple of Easy
 * questions stay as the paper's opening (they come first), and Grade 4 Hard stays
 * a little under half because its Hard pools are the thinnest (9 to 11 questions
 * in Numbers, Algebra, Equations and Operations; 14 in Factors, which the audited
 * shape gives about 6 questions a paper): at a full half those would come round
 * again within about a week of daily mocks. Where a topic has no question
 * left at a difficulty, `spreadDifficulty` moves that question to another topic.
 */
const DIFFICULTY_MIX: Record<number, { easy: number; hard: number }> = {
  4: { easy: 0.05, hard: 0.45 }, // 40 questions: 2 Easy / 20 Medium / 18 Hard
  5: { easy: 0.05, hard: 0.35 }, // 40 questions: 2 Easy / 24 Medium / 14 Hard
};

export type GeneratedTestType = 'quick' | 'half' | 'full' | 'ipm';

/** Size, time and Easy/Medium/Hard budget of a generated test for a grade. */
export function paperConfig(type: GeneratedTestType, grade: number): PaperConfig {
  const base = TEST_CONFIG[type];
  const mix = DIFFICULTY_MIX[grade];
  if (!mix) return { ...base };
  const total = base.totalQuestions;
  const easy = Math.round(total * mix.easy);
  const hard = Math.round(total * mix.hard);
  return { totalQuestions: total, timeLimitMs: base.timeLimitMs, easy, medium: total - easy - hard, hard };
}

/**
 * The share of Hard among the Medium and Hard questions of a grade's full mock
 * (paperConfig('ipm')): Grade 5 is 14 Hard of 38, Grade 4 is 18 of 38. A timed set,
 * which has no Easy questions, keeps the same balance.
 */
export function examHardShare(grade: number): number {
  const cfg = paperConfig('ipm', grade);
  const mediumAndHard = cfg.medium + cfg.hard;
  return mediumAndHard > 0 ? cfg.hard / mediumAndHard : 0.5;
}

// ── Blueprint: which topics a generated test draws, at which difficulty ──────

export interface BlueprintSlot {
  topicId: string;
  subTopicKey?: string;
  /** Topic-tree node of the slot (src/data/topicTree.ts). */
  node?: string;
  count: number;
  easy: number;
  medium: number;
  hard: number;
}

export const TOPIC_NAMES: Record<string, string> = {
  'ch01-05': 'Number System & Place Value',
  'ch06':    'Factors & Multiples',
  'ch07-08': 'Fractions',
  'ch09-10': 'Operations & BODMAS',
  'ch11':    'Decimal Fractions',
  'ch12':    'Decimal Units of Measurement',
  'ch13':    'Algebraic Expressions',
  'ch14':    'Equations',
  'ch15':    'Puzzles & Magic Squares',
  'ch16':    'Sequence & Series',
  'ch17':    'Measurement of Time & Calendar',
  'ch18':    'Angles',
  'ch19':    'Triangles',
  'ch20':    'Quadrilaterals',
  'ch21':    'Circle',
  'dh':      'Data Handling & Graphs',
  // IPM past-paper pools (Grades 2–9)
  'grade2':  'Grade 2 — IPM Practice',
  'grade3':  'Grade 3 — IPM Practice',
  'grade4':  'Grade 4 — IPM Practice',
  'grade5':  'Grade 5 — IPM Practice',
  'grade6':  'Grade 6 — IPM Practice',
  'grade7':  'Grade 7 — IPM Practice',
  'grade8':  'Grade 8 — IPM Practice',
  'grade9':  'Grade 9 — IPM Practice',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Safe JSON parse for stepByStep — never crash on bad data */
/**
 * True when the question has a real worked solution as the review screen would show it
 * (the fix overlay's steps laid on top): a generated paper never draws one without, so
 * the results review always has a solution to show after a miss (audit B8).
 */
export function hasServedWorkedSolution(q: { id: string; stepByStep: string | null }): boolean {
  const served = withFixes({ id: q.id, stepByStep: parseUnknownArray(q.stepByStep ?? '[]', q.id) }, { withSolution: true });
  return hasWorkedSolution(served.stepByStep);
}

/** A question's stored steps; a malformed value is logged (question id only) and gives []. */
function safeParseSteps(json: string | null, questionId: string): unknown[] {
  return parseUnknownArray(json ?? '[]', questionId);
}


// ── Topic counts ─────────────────────────────────────────────────────────────
// Grades 4 and 5 follow a measured paper shape (src/data/mockPaperShape.ts).
// The other grades are built from topicTree examWeight values.

type Difficulty = 'easy' | 'medium' | 'hard';
const DIFFICULTIES: Difficulty[] = ['easy', 'medium', 'hard'];

/**
 * Shares `total` questions out by weight. Each row gets the whole part of what it
 * is owed; the questions left over go to rows picked at random with a chance equal
 * to the fraction they are owed (systematic sampling), so over many papers every
 * row gets exactly its share, no row gets more than one extra, and a row owed half
 * a question is on about every other paper. Rows with no weight get nothing.
 */
export function shapeCounts<K>(rows: Array<{ key: K; weight: number }>, total: number, random: () => number = Math.random): Array<{ key: K; count: number }> {
  const live = rows.filter((r) => r.weight > 0);
  const sum = live.reduce((s, r) => s + r.weight, 0);
  if (sum <= 0 || total <= 0) return [];
  const out = live.map((r) => {
    const exact = (r.weight * total) / sum;
    const whole = Math.floor(exact + 1e-9);
    return { key: r.key, count: whole, rest: Math.max(0, exact - whole) };
  });
  let left = total - out.reduce((s, r) => s + r.count, 0);
  // Walk the rows in a random order along a line where each takes up its
  // fraction; the rows under the points u, u+1, u+2 ... get the extra questions.
  const order = shuffle(out.map((_, i) => i));
  const u = random();
  let cum = 0;
  let k = 0;
  for (let i = 0; i < order.length && k < left; i++) {
    const row = out[order[i]];
    cum += row.rest;
    if (k < left && u + k < cum) { row.count++; row.rest = 0; k++; }
  }
  left -= k;
  // Rounding in floating point can leave one over: the largest fraction takes it.
  while (left > 0) {
    const next = out.slice().sort((a, b) => b.rest - a.rest)[0];
    next.count++;
    next.rest = 0;
    left--;
  }
  return out.filter((r) => r.count > 0).map((r) => ({ key: r.key, count: r.count }));
}

/**
 * How many questions of each slot a generated test may still draw at a
 * difficulty. Returns a count; 0 means the slot has nothing left at that level.
 */
export type SlotSupply = (slot: BlueprintSlot, difficulty: Difficulty) => number;

/**
 * Hands the paper's easy/medium/hard budget out across the slots, in place, one
 * question at a time, always to the level with the most budget left. With
 * `supply`, a slot is only given a level it still has questions for, so a topic
 * with no Hard questions left passes its Hard budget on to a later topic instead
 * of repeating questions or drawing the wrong level.
 */
export function spreadDifficulty(slots: BlueprintSlot[], cfg: PaperConfig, supply?: SlotSupply): void {
  const remaining: Record<Difficulty, number> = { easy: cfg.easy, medium: cfg.medium, hard: cfg.hard };
  for (const slot of slots) {
    for (let i = 0; i < slot.count; i++) {
      let options = supply ? DIFFICULTIES.filter((d) => supply(slot, d) - slot[d] > 0) : DIFFICULTIES;
      if (!options.length) options = DIFFICULTIES;
      let pick: Difficulty = options.indexOf('medium') !== -1 ? 'medium' : options[0];
      for (const d of options) if (remaining[d] > remaining[pick]) pick = d;
      if (remaining[pick] > 0) remaining[pick]--;
      else if (options.indexOf('medium') !== -1) pick = 'medium';
      slot[pick]++;
    }
  }
}

/**
 * The topics of a generated test and how many questions each gets (difficulty
 * not yet set). Extra-practice topics never get a slot. The slots are shuffled so
 * the difficulty budget lands on different topics each time.
 */
export function buildGradeSlots(grade: number, totalQuestions: number): BlueprintSlot[] {
  const topics = getTopicsForGrade(grade).filter(t => !t.id.endsWith('_ipm') && !t.extra);

  const shape = paperShape(grade);
  if (shape) {
    const byId = new Map(topics.map((t) => [t.id, t]));
    const rows = shape
      .filter((r) => byId.has(r.node))
      .map((r) => ({ key: byId.get(r.node)!, weight: r.weight }));
    return shuffle(shapeCounts(rows, totalQuestions)).map(({ key: t, count }) => ({
      topicId: t.dbTopicId, subTopicKey: t.subTopicKey, node: t.id, count, easy: 0, medium: 0, hard: 0,
    }));
  }

  // Calculate raw counts from examWeight, then adjust to hit totalQuestions.
  // Floor of 1 keeps every topic represented when the paper is at least as long
  // as the topic list; when it's shorter use a floor of 0 so the counts can still
  // sum to exactly the target, covering the highest-weight topics.
  const floor = totalQuestions >= topics.length ? 1 : 0;
  const raw = topics.map(t => ({
    topic: t,
    rawCount: Math.max(floor, Math.round(t.examWeight * totalQuestions)),
    examWeight: t.examWeight,
  }));

  // Adjust to hit exact total
  let sum = raw.reduce((s, r) => s + r.rawCount, 0);
  while (sum > totalQuestions) {
    // Shrink the largest slot (that's above the floor)
    const largest = raw.filter(r => r.rawCount > floor).sort((a, b) => b.rawCount - a.rawCount)[0];
    if (!largest) break;
    largest.rawCount--;
    sum--;
  }
  while (sum < totalQuestions) {
    // Grow the slot with highest weight
    const best = raw.sort((a, b) => b.examWeight - a.examWeight)[0];
    best.rawCount++;
    sum++;
  }

  return raw
    .filter(r => r.rawCount > 0)
    .map(r => ({
      topicId: r.topic.dbTopicId, subTopicKey: r.topic.subTopicKey, node: r.topic.id,
      count: r.rawCount, easy: 0, medium: 0, hard: 0,
    }));
}

/**
 * How many questions each topic-tree node gets on a 40-question mock, on
 * average: from the grade's paper shape where there is one (following the
 * MOCK_AUDITED_WEIGHTS switch), else from topicTree `examWeight`. A node with no
 * slot (extra practice, Grade 4 Data Handling, Ratio under the audited shape) is 0.
 */
export function mockQuestionsPer40(grade: number): Record<string, number> {
  const out: Record<string, number> = {};
  const topics = getTopicsForGrade(grade).filter(t => !t.id.endsWith('_ipm'));
  for (const t of topics) out[t.id] = 0;
  const shape = paperShape(grade);
  if (shape) {
    const rows = shape.filter((r) => r.node in out && r.weight > 0);
    const sum = rows.reduce((s, r) => s + r.weight, 0);
    for (const r of rows) out[r.node] = (r.weight * 40) / sum;
    return out;
  }
  for (const t of topics) if (!t.extra) out[t.id] = Math.max(0, t.examWeight) * 40;
  return out;
}

/**
 * The blueprint of a generated test: its slots with the paper's difficulty
 * budget (cfg.easy/medium/hard) handed out GLOBALLY across them, so small slots
 * do not all collapse to Medium. `supply`, when known, keeps each slot to the
 * levels it still has questions for.
 */
export function buildGradeBlueprint(grade: number, cfg: PaperConfig, supply?: SlotSupply): BlueprintSlot[] {
  const slots = buildGradeSlots(grade, cfg.totalQuestions);
  spreadDifficulty(slots, cfg, supply);
  return slots;
}

// ── PYQ Paper Generator ───────────────────────────────────────────────────────

/**
 * Where each grade's real past papers live in the bank: the `source` is the
 * prefix followed by the year. `topicId` is set where a prefix is shared by
 * more than one grade. `fullSize` is the number of questions on the real paper.
 * Grades 2 and 7 have no papers split by year.
 */
const PAST_PAPER_FAMILY: Record<number, { prefix: string; alsoPrefix?: string; topicId?: string; fullSize: number }> = {
  3: { prefix: 'g3_mega_final_', topicId: 'grade3', fullSize: 15 },
  // Grade 4's papers came in two batches: 2016-2019 as previous_year_, 2020 onwards as g4_mse_final_.
  4: { prefix: 'previous_year_', alsoPrefix: 'g4_mse_final_', fullSize: 40 },
  5: { prefix: 'g5_final_', topicId: 'grade5', fullSize: 40 },
  6: { prefix: 'g6_final_', topicId: 'grade6', fullSize: 40 },
  8: { prefix: 'mega_final_', topicId: 'grade8', fullSize: 15 },
  9: { prefix: 'mega_final_', topicId: 'grade9', fullSize: 15 },
};

/** A paper is only offered when at least this share of its questions is in the bank. */
const PAST_PAPER_MIN_SHARE = 0.75;
/** Time allowed per question on a past paper: the real 40-question paper allows 60 minutes. */
const PAST_PAPER_MS_PER_QUESTION = 90 * 1000;

/**
 * The real exam's pace, per question: the same 90 seconds a past paper allows (the
 * real 40-question paper allows 60 minutes, as the full mock does). A timed set on one
 * topic (src/lib/timedSetPaper.ts) keeps this pace.
 */
export const EXAM_PACE_MS_PER_QUESTION = PAST_PAPER_MS_PER_QUESTION;

export interface PastPaperInfo {
  year: number;
  /** Questions of this paper held in the bank. */
  questions: number;
  /** Questions on the real paper. */
  fullSize: number;
  minutes: number;
}

function pastPaperMinutes(questions: number): number {
  return Math.ceil((questions * PAST_PAPER_MS_PER_QUESTION) / 60000);
}

function pastPaperPrefixes(family: { prefix: string; alsoPrefix?: string }): string[] {
  return family.alsoPrefix ? [family.prefix, family.alsoPrefix] : [family.prefix];
}

/** The real past papers that can be offered to a grade, newest first. */
export async function listPastPapers(grade: number): Promise<PastPaperInfo[]> {
  const family = PAST_PAPER_FAMILY[grade];
  if (!family) return [];

  const prefixes = pastPaperPrefixes(family);
  const groups = await prisma.question.groupBy({
    by: ['source'],
    where: {
      OR: prefixes.map((p) => ({ source: { startsWith: p } })),
      ...(family.topicId ? { topicId: family.topicId } : {}),
      ...USABLE_QUESTION_FILTER,
    },
    _count: { _all: true },
  });

  // One paper per year; if both batches hold a year, the first prefix wins.
  const papers: PastPaperInfo[] = [];
  const seenYears: Record<number, boolean> = {};
  for (let p = 0; p < prefixes.length; p++) {
    for (let i = 0; i < groups.length; i++) {
      const source = groups[i].source;
      if (source.indexOf(prefixes[p]) !== 0) continue;
      const tail = source.slice(prefixes[p].length);
      if (!/^\d{4}$/.test(tail)) continue;
      const year = parseInt(tail, 10);
      if (seenYears[year]) continue;
      const questions = groups[i]._count._all;
      if (questions < family.fullSize * PAST_PAPER_MIN_SHARE) continue;
      seenYears[year] = true;
      papers.push({ year, questions, fullSize: family.fullSize, minutes: pastPaperMinutes(questions) });
    }
  }
  papers.sort((a, b) => b.year - a.year);
  return papers;
}

/**
 * A real past paper for the child's grade: the actual questions of that year,
 * in the paper's own order, and nothing else.
 */
export async function generatePYQPaper(year: PYQYear, grade: number = 4) {
  const family = PAST_PAPER_FAMILY[grade];
  if (!family) {
    throw new Error(`No past papers for grade ${grade}`);
  }
  const sources = pastPaperPrefixes(family).map((p) => `${p}${year}`);

  const found = await prisma.question.findMany({
    where: { source: { in: sources }, ...(family.topicId ? { topicId: family.topicId } : {}), ...USABLE_QUESTION_FILTER },
    // Ids carry the question number (PYQ_2016_Q01, EXT_G5_FP_2016_002), so this is the paper's order.
    orderBy: { id: 'asc' },
    select: {
      id: true, topicId: true, difficulty: true, source: true,
      questionText: true, questionLatex: true,
      option1: true, option2: true, option3: true, option4: true,
      correctAnswer: true, hint1: true, hint2: true, hint3: true,
      stepByStep: true,
      misconceptionA: true, misconceptionB: true, misconceptionC: true, misconceptionD: true,
      subTopic: true, year: true, questionNumber: true,
    },
  });

  // If both batches hold this year, serve the one `listPastPapers` lists: the
  // first prefix (in order) that holds enough of the paper. A year asked for
  // directly that no batch holds enough of gets its fullest batch, never a mix.
  const batches = sources.map((s) => found.filter((q) => q.source === s));
  let questions = batches[0];
  let chosen = false;
  for (let i = 0; i < batches.length; i++) {
    if (batches[i].length >= family.fullSize * PAST_PAPER_MIN_SHARE) {
      questions = batches[i];
      chosen = true;
      break;
    }
  }
  if (!chosen) {
    for (let i = 1; i < batches.length; i++) {
      if (batches[i].length > questions.length) questions = batches[i];
    }
  }

  if (questions.length === 0) {
    throw new Error(`No PYQ questions found for year ${year}`);
  }

  return {
    questions: questions.map((q) => ({
      ...q,
      stepByStep: safeParseSteps(q.stepByStep, q.id),
    })),
    timeLimitMs:    questions.length * PAST_PAPER_MS_PER_QUESTION,
    totalQuestions: questions.length,
  };
}

// ── IPM Blueprint Paper Generator ─────────────────────────────────────────────

/**
 * Source prefixes of every real past paper in the bank, for every grade. A
 * past-paper source is the prefix followed by the year (g5_final_2019), so a
 * prefix covers future years too. Built from PAST_PAPER_FAMILY, plus
 * `official_ipm_`, a year-tagged real paper source no family serves.
 */
export const PAST_PAPER_SOURCE_PREFIXES: string[] = (() => {
  const out: string[] = [];
  const grades = Object.keys(PAST_PAPER_FAMILY);
  for (let i = 0; i < grades.length; i++) {
    const family = PAST_PAPER_FAMILY[Number(grades[i])];
    const prefixes = pastPaperPrefixes(family);
    for (let p = 0; p < prefixes.length; p++) {
      if (out.indexOf(prefixes[p]) === -1) out.push(prefixes[p]);
    }
  }
  if (out.indexOf('official_ipm_') === -1) out.push('official_ipm_');
  return out;
})();

/** True for a question from a real past paper (of any grade). */
export function isPastPaperSource(source: string | null | undefined): boolean {
  if (!source) return false;
  for (let i = 0; i < PAST_PAPER_SOURCE_PREFIXES.length; i++) {
    if (source.indexOf(PAST_PAPER_SOURCE_PREFIXES[i]) === 0) return true;
  }
  return false;
}

/**
 * Sources excluded by name from generated mock papers. Generated sources are
 * gated by their serve flags:
 *   - `ipm_textbook` (real exam stems) — allowed once `AI_TEXTBOOK_SERVE` is on.
 *   - `ai_generated` (synthetic) — normally barred from mocks for exam realism;
 *     allowed only when `EQUAL_SURFACING` AND `AI_QUESTIONS_SERVE` are both on
 *     (the product decision to stop discriminating by source quality).
 */
function mockExcludedSources(): string[] {
  const excluded: string[] = [];
  const serveAiInMocks = isEqualSurfacingEnabled() && isAiQuestionsServeEnabled();
  if (!serveAiInMocks) excluded.push('ai_generated');
  if (!isAiTextbookServeEnabled()) excluded.push('ipm_textbook');
  return excluded;
}

/**
 * The `where` fragment that keeps a generated paper (quick test, full mock) to
 * the sources it may use. Real past-paper questions of every grade are always
 * left out, by prefix: they are reserved for the past-paper sittings.
 */
export function mockSourceWhere(): {
  source: { notIn: string[] };
  NOT: Array<{ source: { startsWith: string } }>;
} {
  return {
    source: { notIn: mockExcludedSources() },
    NOT: PAST_PAPER_SOURCE_PREFIXES.map((p) => ({ source: { startsWith: p } })),
  };
}

/** True for a source a generated test may draw from: `mockSourceWhere` for one row. */
export function isMockEligibleSource(source: string | null | undefined): boolean {
  if (isPastPaperSource(source)) return false;
  return mockExcludedSources().indexOf(source ?? '') === -1;
}

const QUESTION_SELECT = {
  id: true, topicId: true, difficulty: true, source: true,
  questionText: true, questionLatex: true,
  option1: true, option2: true, option3: true, option4: true,
  correctAnswer: true, hint1: true, hint2: true, hint3: true,
  stepByStep: true,
  misconceptionA: true, misconceptionB: true, misconceptionC: true, misconceptionD: true,
  subTopic: true,
} as const;

export interface PaperConfig {
  totalQuestions: number;
  timeLimitMs: number;
  easy: number;
  medium: number;
  hard: number;
}

/**
 * True for a question of one of the grade's extra-practice topics (topicTree
 * `extra: true`). Those are not chapters of the real paper, so no test draws them:
 * not from a slot, and not from the whole-grade pool a slot falls back on.
 */
export function isExtraPracticeQuestion(subTopic: string | null | undefined, extraKeys: string[]): boolean {
  for (let i = 0; i < extraKeys.length; i++) {
    if (matchesSubTopicKey(subTopic, extraKeys[i])) return true;
  }
  return false;
}

/** How many of a child's latest generated tests a new test tries not to repeat. */
export const RECENT_TESTS_AVOIDED = 10;

/**
 * The questions of the child's latest generated tests (any status: an abandoned
 * test was still seen), mapped to how far back they were seen: 0 for the latest
 * test, 1 for the one before, and so on. Past-paper sittings are left out: their
 * questions never go on a generated test.
 */
export async function recentTestQuestions(studentId: string): Promise<Map<string, number>> {
  const recentTests = await prisma.mockTest.findMany({
    where: { studentId, type: { not: 'pyq' } },
    orderBy: { startedAt: 'desc' },
    take: RECENT_TESTS_AVOIDED,
    select: { responses: { select: { questionId: true } } },
  });
  const seen = new Map<string, number>();
  for (let t = 0; t < recentTests.length; t++) {
    for (const r of recentTests[t].responses) {
      if (!seen.has(r.questionId)) seen.set(r.questionId, t);
    }
  }
  return seen;
}

/**
 * Picks one question at random from `pool` that is not yet on this paper. A
 * question the child has not met in a recent test comes first; failing that,
 * the one met longest ago. Returns whether the pick was unseen.
 */
export function pickFresh<T extends { id: string }>(
  pool: T[],
  used: Set<string>,
  seen: Map<string, number>,
  random: () => number = Math.random,
): { question: T; unseen: boolean } | null {
  let best: T[] = [];
  let bestAge = -1;
  for (const q of pool) {
    if (used.has(q.id)) continue;
    const age = seen.has(q.id) ? seen.get(q.id)! : Number.POSITIVE_INFINITY;
    if (age > bestAge) { best = [q]; bestAge = age; }
    else if (age === bestAge) best.push(q);
  }
  if (!best.length) return null;
  return { question: best[Math.floor(random() * best.length)], unseen: bestAge === Number.POSITIVE_INFINITY };
}

const NEAREST: Record<string, string[]> = {
  Easy: ['Medium', 'Hard'],
  Medium: ['Easy', 'Hard'],
  Hard: ['Medium', 'Easy'],
};

const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/**
 * The generator of every generated test (quick, half, full and the 40-question
 * mock) for every grade. Topics follow the grade's blueprint; questions come
 * from every source a generated test may use (`mockSourceWhere`), with no
 * preference between them, and avoid the child's recent tests.
 */
async function generateBlueprintPaper(studentId: string, grade: number, cfg: PaperConfig) {
  const seen = await recentTestQuestions(studentId);

  const slots = buildGradeSlots(grade, cfg.totalQuestions);
  const topicIds = Array.from(new Set(slots.map(b => b.topicId)));

  // Extra-practice questions are dropped here, so neither a slot nor the
  // whole-grade fallback pool below can put one on a test. So is a question with
  // no real worked solution: the review after the test must be able to show one.
  const extraKeys = extraTopicKeys(grade);
  const allQuestions = (await prisma.question.findMany({
    where: {
      topicId: { in: topicIds },
      ...mockSourceWhere(),
      ...USABLE_QUESTION_FILTER,
    },
    select: QUESTION_SELECT,
  })).filter((q) => !isExtraPracticeQuestion(q.subTopic, extraKeys) && hasServedWorkedSolution(q));

  type QRow = typeof allQuestions[number];

  // Pool by topicId (or topicId + subTopicKey) + difficulty.
  function buildPoolKey(slot: BlueprintSlot, difficulty: string): string {
    return slot.subTopicKey
      ? `${slot.topicId}__${slot.subTopicKey}__${difficulty}`
      : `${slot.topicId}__${difficulty}`;
  }

  const poolMap = new Map<string, QRow[]>();
  for (const slot of slots) {
    for (const diff of ['Easy', 'Medium', 'Hard']) {
      const key = buildPoolKey(slot, diff);
      if (poolMap.has(key)) continue;
      poolMap.set(key, allQuestions.filter(q => {
        if (q.topicId !== slot.topicId) return false;
        if (q.difficulty !== diff) return false;
        return slot.subTopicKey ? matchesSubTopicKey(q.subTopic, slot.subTopicKey) : true;
      }));
    }
  }

  // Whole-topic pools per topicId + difficulty (ignoring subTopicKey), used only
  // when a keyed slot has run out of its own questions.
  const fallbackPool = new Map<string, QRow[]>();
  for (const q of allQuestions) {
    const key = `${q.topicId}__${q.difficulty}`;
    if (!fallbackPool.has(key)) fallbackPool.set(key, []);
    fallbackPool.get(key)!.push(q);
  }

  // Difficulty: hand out the paper's budget, keeping each slot to the levels it
  // has unseen questions for (or, when it has none unseen, any questions for).
  const unseenCount = (pool: QRow[]) => pool.reduce((n, q) => n + (seen.has(q.id) ? 0 : 1), 0);
  const supply: SlotSupply = (slot, d) => {
    const pools = DIFFICULTIES.map((x) => poolMap.get(buildPoolKey(slot, DIFFICULTY_LABEL[x])) ?? []);
    const anyUnseen = pools.some((p) => unseenCount(p) > 0);
    const pool = poolMap.get(buildPoolKey(slot, DIFFICULTY_LABEL[d])) ?? [];
    return anyUnseen ? unseenCount(pool) : pool.length;
  };
  spreadDifficulty(slots, cfg, supply);

  function pickOne(slot: BlueprintSlot, difficulty: string, used: Set<string>): QRow | null {
    // The paper's promise is its spread of topics: stay on the topic, taking the
    // nearest difficulty before a question the child met in a recent test.
    const levels = [difficulty, ...NEAREST[difficulty]];
    let fallback: { question: QRow; unseen: boolean } | null = null;
    for (const level of levels) {
      const got = pickFresh(poolMap.get(buildPoolKey(slot, level)) ?? [], used, seen);
      if (got && got.unseen) return got.question;
      if (got && !fallback) fallback = got;
    }
    if (fallback) return fallback.question;
    // The keyed topic has run out entirely: the broader pool of its DB topic.
    if (slot.subTopicKey) {
      for (const level of levels) {
        const got = pickFresh(fallbackPool.get(`${slot.topicId}__${level}`) ?? [], used, seen);
        if (got) return got.question;
      }
    }
    return null;
  }

  const easy:   QRow[] = [];
  const medium: QRow[] = [];
  const hard:   QRow[] = [];
  const used = new Set<string>();

  for (const slot of slots) {
    const diffs: Array<[string, number]> = [
      ['Easy', slot.easy], ['Medium', slot.medium], ['Hard', slot.hard],
    ];
    for (const [diff, count] of diffs) {
      for (let i = 0; i < count; i++) {
        const q = pickOne(slot, diff, used);
        if (!q) continue;
        used.add(q.id);
        if (q.difficulty === 'Easy')   easy.push(q);
        else if (q.difficulty === 'Medium') medium.push(q);
        else hard.push(q);
      }
    }
  }

  const ordered = [...shuffle(easy), ...shuffle(medium), ...shuffle(hard)].slice(0, cfg.totalQuestions);

  if (ordered.length < cfg.totalQuestions) {
    console.warn(`[mockTest] blueprint paper generated ${ordered.length}/${cfg.totalQuestions} questions — insufficient pool for grade ${grade}`);
  }

  return {
    questions: ordered.map((q) => ({
      ...q,
      stepByStep: safeParseSteps(q.stepByStep, q.id),
    })),
    timeLimitMs:    cfg.timeLimitMs,
    totalQuestions: ordered.length,
  };
}

// ── Main Generator ────────────────────────────────────────────────────────────

export async function generateMockPaper(
  studentId: string,
  type: GeneratedTestType | 'pyq',
  year?: PYQYear,
  grade: number = 4,
) {
  if (type === 'pyq') {
    if (!year) throw new Error('A past paper needs a year');
    return generatePYQPaper(year, grade);
  }
  return generateBlueprintPaper(studentId, grade, paperConfig(type, grade));
}

// ── Time limit and grading ────────────────────────────────────────────────────

/**
 * How long after its time limit a test still accepts answers (network delay, a
 * save queued while offline). The same grace keeps the explanations of a test's
 * questions locked (see the teach and explain routes), so a child can never read
 * an explanation while the test still takes answers.
 */
export const TEST_GRACE_MS = 10 * 60_000;

/** The moment (ms) after which a test takes no more answers. */
export function answerDeadlineMs(test: { startedAt: Date; timeLimitMs: number }): number {
  return test.startedAt.getTime() + test.timeLimitMs + TEST_GRACE_MS;
}

/** True once a test can take no more answers. */
export function isPastAnswerDeadline(test: { startedAt: Date; timeLimitMs: number }, nowMs: number = Date.now()): boolean {
  return nowMs > answerDeadlineMs(test);
}

export interface GradableResponse {
  id: string;
  selectedAnswer: string | null;
  answeredAt: Date | null;
  correctAnswer: string;
}

/**
 * Sorts a test's responses for grading. Only answers saved by the deadline
 * count; an answer saved later (it slipped past the cut-off in a race) is
 * treated as not answered. A row with an answer but no save time predates
 * `answeredAt` and counts.
 */
export function gradeResponses(
  responses: GradableResponse[],
  deadlineMs: number,
): { correctIds: string[]; notCorrectIds: string[]; lateIds: string[] } {
  const correctIds: string[] = [];
  const notCorrectIds: string[] = [];
  const lateIds: string[] = [];
  for (let i = 0; i < responses.length; i++) {
    const r = responses[i];
    if (r.selectedAnswer == null) { notCorrectIds.push(r.id); continue; }
    if (r.answeredAt && r.answeredAt.getTime() > deadlineMs) { lateIds.push(r.id); continue; }
    if (r.selectedAnswer === r.correctAnswer) correctIds.push(r.id);
    else notCorrectIds.push(r.id);
  }
  return { correctIds, notCorrectIds, lateIds };
}

/**
 * Grades an open test and marks it completed, scoring only the answers saved
 * in time. Completion is conditional (status still `in_progress`), so when two
 * requests race only one of them grades: `completed` is true for that one only,
 * and only that caller may award XP.
 */
export async function completeMockTest(
  testId: string,
  studentId: string,
): Promise<{ completed: boolean; correct: number }> {
  return prisma.$transaction(async (tx) => {
    const test = await tx.mockTest.findFirst({
      where: { id: testId, studentId },
      select: { status: true, startedAt: true, timeLimitMs: true, totalQuestions: true },
    });
    if (!test || test.status !== 'in_progress') return { completed: false, correct: 0 };

    // Time used never reads as more than the time allowed (a test graded after it ran out).
    const completedAt = new Date(Math.min(Date.now(), test.startedAt.getTime() + test.timeLimitMs));
    const claim = await tx.mockTest.updateMany({
      where: { id: testId, studentId, status: 'in_progress' },
      data: { status: 'completed', completedAt },
    });
    if (claim.count !== 1) return { completed: false, correct: 0 };

    const rows = await tx.mockTestResponse.findMany({
      where: { mockTestId: testId },
      select: { id: true, selectedAnswer: true, answeredAt: true, question: { select: { correctAnswer: true } } },
    });
    const { correctIds, notCorrectIds, lateIds } = gradeResponses(
      rows.map((r) => ({
        id: r.id,
        selectedAnswer: r.selectedAnswer,
        answeredAt: r.answeredAt,
        correctAnswer: r.question.correctAnswer,
      })),
      answerDeadlineMs(test),
    );

    if (correctIds.length > 0) {
      await tx.mockTestResponse.updateMany({ where: { id: { in: correctIds } }, data: { isCorrect: true } });
    }
    if (notCorrectIds.length > 0) {
      await tx.mockTestResponse.updateMany({ where: { id: { in: notCorrectIds } }, data: { isCorrect: false } });
    }
    if (lateIds.length > 0) {
      await tx.mockTestResponse.updateMany({
        where: { id: { in: lateIds } },
        data: { isCorrect: false, selectedAnswer: null },
      });
    }

    const correct = correctIds.length;
    await tx.mockTest.update({
      where: { id: testId },
      data: { score: correct, accuracy: test.totalQuestions > 0 ? correct / test.totalQuestions : 0 },
    });
    return { completed: true, correct };
  }, { timeout: 15_000 });
}

/** XP for a graded test: 15 per correct answer. */
export const MOCK_TEST_XP_PER_CORRECT = 15;

