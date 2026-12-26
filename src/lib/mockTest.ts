import { prisma, USABLE_QUESTION_FILTER } from '@/lib/db';
import { isAiTextbookServeEnabled, isAiQuestionsServeEnabled, isEqualSurfacingEnabled } from '@/lib/llm/featureFlags';
import { getTopicsForGrade, extraTopicKeys } from '@/data/topicTree';
import { shuffle } from '@/lib/shuffle';
import { matchesSubTopicKey } from '@/lib/sharedUtils';
import type { TestType, PYQYear } from '@/types';

// ── Config ────────────────────────────────────────────────────────────────────

export const TEST_CONFIG = {
  quick: { totalQuestions: 15, timeLimitMs: 20 * 60 * 1000, easy: 4, medium: 6,  hard: 5  },
  half:  { totalQuestions: 30, timeLimitMs: 40 * 60 * 1000, easy: 8, medium: 12, hard: 10 },
  full:  { totalQuestions: 50, timeLimitMs: 60 * 60 * 1000, easy: 15, medium: 20, hard: 15 },
  ipm:   { totalQuestions: 40, timeLimitMs: 60 * 60 * 1000, easy: 9, medium: 19, hard: 12 },
  pyq:   { totalQuestions: 40, timeLimitMs: 60 * 60 * 1000, easy: 0, medium: 0,  hard: 0  },
} as const;

// ── IPM Blueprint (from metadata.mockTestBlueprint) ───────────────────────────
// Each entry: topicId (DB), count, difficulty breakdown (E/M/H)
// Source: ch01→ch01-05, ch07→ch07-08, ch09→ch09-10, roman→ch01-05 (merged)

export interface BlueprintSlot {
  topicId: string;
  subTopicKey?: string;
  count: number;
  easy: number;
  medium: number;
  hard: number;
}

// Grade 4: hand-tuned to match real IPM paper distribution (2016-2025 analysis)
// dh removed (Data Handling not tested in real IPM), ch09-10 bumped from 2→3
const MOCK_BLUEPRINT: BlueprintSlot[] = [
  { topicId: 'ch01-05', count: 5, easy: 1, medium: 3, hard: 1 }, // Numbers, Place Value, Roman, Squares
  { topicId: 'ch06',    count: 4, easy: 1, medium: 2, hard: 1 }, // Factors, Divisibility, LCM/HCF
  { topicId: 'ch07-08', count: 3, easy: 1, medium: 1, hard: 1 }, // Fractions
  { topicId: 'ch09-10', count: 3, easy: 1, medium: 1, hard: 1 }, // Operations & BODMAS
  { topicId: 'ch11',    count: 3, easy: 1, medium: 1, hard: 1 }, // Decimal Fractions
  { topicId: 'ch12',    count: 2, easy: 1, medium: 1, hard: 0 }, // Units of Measurement
  { topicId: 'ch13',    count: 2, easy: 0, medium: 1, hard: 1 }, // Algebraic Expressions
  { topicId: 'ch14',    count: 3, easy: 1, medium: 1, hard: 1 }, // Equations
  { topicId: 'ch15',    count: 3, easy: 0, medium: 1, hard: 2 }, // Puzzles & Magic Squares
  { topicId: 'ch16',    count: 2, easy: 0, medium: 1, hard: 1 }, // Sequences
  { topicId: 'ch17',    count: 2, easy: 0, medium: 1, hard: 1 }, // Time & Calendar
  { topicId: 'ch18',    count: 2, easy: 1, medium: 1, hard: 0 }, // Angles
  { topicId: 'ch19',    count: 2, easy: 0, medium: 1, hard: 1 }, // Triangles
  { topicId: 'ch20',    count: 3, easy: 1, medium: 1, hard: 1 }, // Quadrilaterals
  { topicId: 'ch21',    count: 1, easy: 0, medium: 1, hard: 0 }, // Circle
]; // Total: 40

const ALL_TOPIC_IDS = [
  'ch01-05', 'ch06', 'ch07-08', 'ch09-10', 'ch11', 'ch12',
  'ch13', 'ch14', 'ch15', 'ch16', 'ch17', 'ch18', 'ch19', 'ch20', 'ch21', 'dh',
];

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
function safeParseSteps(json: string | null): unknown[] {
  try { return JSON.parse(json ?? '[]'); } catch { return []; }
}


// ── Dynamic Blueprint for Grades 2-3, 5-9 ────────────────────────────────────
// Builds a blueprint from topicTree examWeight values.
// Uses subTopicKey for filtering within the gradeN pool.

/**
 * The shape of the real paper, where it has been measured from the real papers
 * held in the bank: questions per topic in a 40-question paper, by subTopicKey.
 *
 * Grade 5 (Std V finals 2016-2025, `python scripts/audit/past_papers.py`): the
 * paper has 20 chapters with about two questions each. Two pairs of chapters
 * share a topic here (Numbers + Place value; Perimeter + Area), hence the 4s.
 * Triangles, Integers and Divisibility are in the topic tree but not in the
 * real papers, so a paper built to this shape leaves them out.
 */
const REAL_PAPER_SHAPE: Record<number, Array<[string, number]>> = {
  5: [
    ['place value', 4], ['sequence', 2], ['square', 2], ['addition', 2], ['multiplication', 2],
    ['bodmas', 2], ['equation', 2], ['algebra', 2], ['hcf', 2], ['fraction', 2],
    ['decimal', 2], ['ratio', 2], ['money', 2], ['profit', 2], ['interest', 2],
    ['speed', 2], ['angle', 2], ['area', 4],
  ], // Total: 40
};

/**
 * Topic counts for a paper of `total` questions built to the real paper's
 * shape. A 40-question paper gets the shape exactly; a shorter one keeps the
 * proportions and spreads what is left over across as many different topics as
 * it can, a different set each time.
 */
function realShapeCounts(grade: number, total: number): Array<{ subTopicKey: string; count: number }> | null {
  const shape = REAL_PAPER_SHAPE[grade];
  if (!shape) return null;
  const full = shape.reduce((s, row) => s + row[1], 0);
  const rows = shape.map((row) => {
    const exact = (row[1] * total) / full;
    return { subTopicKey: row[0], count: Math.floor(exact), rest: exact - Math.floor(exact), tie: Math.random() };
  });
  let left = total - rows.reduce((s, r) => s + r.count, 0);
  const byRest = rows.slice().sort((a, b) => (b.rest - a.rest) || (a.tie - b.tie));
  for (let i = 0; left > 0 && byRest.length > 0; i = (i + 1) % byRest.length) {
    byRest[i].count++;
    left--;
  }
  return rows.filter((r) => r.count > 0).map((r) => ({ subTopicKey: r.subTopicKey, count: r.count }));
}

/** Hands the paper's easy/medium/hard budget out across the slots, in place. */
function spreadDifficulty(slots: BlueprintSlot[], cfg: PaperConfig): void {
  const remaining: Record<'easy' | 'medium' | 'hard', number> = {
    easy: cfg.easy, medium: cfg.medium, hard: cfg.hard,
  };
  for (const slot of slots) {
    for (let i = 0; i < slot.count; i++) {
      const pick = (['easy', 'medium', 'hard'] as const)
        .reduce((best, d) => (remaining[d] > remaining[best] ? d : best), 'medium' as 'easy' | 'medium' | 'hard');
      if (remaining[pick] > 0) {
        remaining[pick]--;
        slot[pick]++;
      } else {
        slot.medium++;
      }
    }
  }
}

export function buildGradeBlueprint(grade: number, cfg: PaperConfig): BlueprintSlot[] {
  // Extra-practice topics are not chapters of the real paper: they never get a slot
  // (without this, the floor of 1 below would hand each of them a question).
  const topics = getTopicsForGrade(grade).filter(t => !t.id.endsWith('_ipm') && !t.extra);
  const totalQuestions = cfg.totalQuestions;

  // Where the real paper's shape is known, the paper is built to it. The slots
  // are shuffled so the difficulty budget lands on different topics each time.
  const real = realShapeCounts(grade, totalQuestions);
  if (real) {
    const dbTopicId = topics.length > 0 ? topics[0].dbTopicId : `grade${grade}`;
    const slots: BlueprintSlot[] = shuffle(real).map((r) => ({
      topicId: dbTopicId, subTopicKey: r.subTopicKey, count: r.count, easy: 0, medium: 0, hard: 0,
    }));
    spreadDifficulty(slots, cfg);
    return slots;
  }

  // Calculate raw counts from examWeight, then adjust to hit totalQuestions.
  // Floor of 1 keeps every topic represented when the paper is at least as long
  // as the topic list; when it's shorter (e.g. a 15-question quick test over
  // Grade 5's 21 topics) use a floor of 0 so the counts can still sum to exactly
  // the target — covering the highest-weight topics instead of forcing all-to-1
  // (which would otherwise over-represent trivial topics and get truncated).
  const floor = totalQuestions >= topics.length ? 1 : 0;
  const raw = topics.map(t => ({
    topicId: t.dbTopicId,
    subTopicKey: t.subTopicKey,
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

  // Keep only slots that carry questions, then hand out the paper's difficulty
  // budget (cfg.easy/medium/hard) GLOBALLY across them. Per-slot rounding
  // collapses low-count slots to all-medium (e.g. a 15-question quick paper where
  // every slot holds one question); a global pass preserves the intended
  // easy/medium/hard mix regardless of how small each slot is.
  const slots: BlueprintSlot[] = raw
    .filter(r => r.rawCount > 0)
    .map(r => ({ topicId: r.topicId, subTopicKey: r.subTopicKey, count: r.rawCount, easy: 0, medium: 0, hard: 0 }));

  // Draws from the largest remaining bucket so the global mix matches cfg and
  // difficulties spread across topics; falls back to medium once exhausted.
  spreadDifficulty(slots, cfg);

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
      stepByStep: safeParseSteps(q.stepByStep),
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

/**
 * Subtopic-blueprint paper generator. Used for the IPM paper and — for keyed
 * grades (2-3, 5-9), which are a single DB pool subdivided by subTopicKey — for
 * quick/half/full too, since the chapter-based distribution collapses to one
 * question for those grades. `cfg` scales the blueprint to the test size.
 */
async function generateBlueprintPaper(studentId: string, grade: number, cfg: PaperConfig) {
  const equalSurfacing = isEqualSurfacingEnabled();

  // Avoid questions used in last 3 tests
  const recentTests = await prisma.mockTest.findMany({
    where: { studentId, status: 'completed' },
    orderBy: { completedAt: 'desc' },
    take: 3,
    select: { responses: { select: { questionId: true } } },
  });
  const recentIds = new Set(
    recentTests.flatMap((t) => t.responses.map((r) => r.questionId)),
  );

  // All grades now use blueprint-based topic distribution
  const blueprint = grade === 4 ? MOCK_BLUEPRINT : buildGradeBlueprint(grade, cfg);

  // Collect all DB topic IDs needed
  const topicIds = Array.from(new Set(blueprint.map(b => b.topicId)));

  // Extra-practice questions are dropped here, so neither a slot nor the
  // whole-grade fallback pool below can put one on a test.
  const extraKeys = extraTopicKeys(grade);
  const allQuestions = (await prisma.question.findMany({
    where: {
      topicId: { in: topicIds },
      ...mockSourceWhere(),
      ...USABLE_QUESTION_FILTER,
    },
    select: QUESTION_SELECT,
  })).filter((q) => !isExtraPracticeQuestion(q.subTopic, extraKeys));

  type QRow = typeof allQuestions[number];

  // Pool by topicId (or subTopicKey) + difficulty
  // For grades 2-3,5-9: further filter by subTopic ILIKE within the gradeN pool
  function buildPoolKey(slot: BlueprintSlot, difficulty: string): string {
    return slot.subTopicKey
      ? `${slot.topicId}__${slot.subTopicKey}__${difficulty}`
      : `${slot.topicId}__${difficulty}`;
  }

  const poolMap = new Map<string, QRow[]>();
  for (const slot of blueprint) {
    for (const diff of ['Easy', 'Medium', 'Hard']) {
      const key = buildPoolKey(slot, diff);
      const filtered = allQuestions.filter(q => {
        if (q.topicId !== slot.topicId) return false;
        if (q.difficulty !== diff) return false;
        if (slot.subTopicKey) {
          return matchesSubTopicKey(q.subTopic, slot.subTopicKey);
        }
        return true;
      });
      poolMap.set(key, filtered);
    }
  }

  // Also build fallback pools per topicId+difficulty (ignoring subTopicKey)
  // Used when a subTopicKey-filtered pool runs dry
  const fallbackPool = new Map<string, QRow[]>();
  for (const q of allQuestions) {
    const key = `${q.topicId}__${q.difficulty}`;
    if (!fallbackPool.has(key)) fallbackPool.set(key, []);
    fallbackPool.get(key)!.push(q);
  }

  function pickOne(slot: BlueprintSlot, difficulty: string, used: Set<string>): QRow | null {
    const key = buildPoolKey(slot, difficulty);
    let pool = poolMap.get(key) ?? [];
    let candidates = pool.filter(q => !used.has(q.id) && !recentIds.has(q.id) && (equalSurfacing || q.source === 'hand_crafted'));
    if (!candidates.length) candidates = pool.filter(q => !used.has(q.id) && !recentIds.has(q.id));
    if (!candidates.length) candidates = pool.filter(q => !used.has(q.id));
    // The topic has run out at this difficulty: stay on the topic and take the
    // nearest difficulty, since the paper's promise is its spread of topics.
    if (!candidates.length && slot.subTopicKey) {
      const nearest = difficulty === 'Medium' ? ['Easy', 'Hard'] : ['Medium', difficulty === 'Easy' ? 'Hard' : 'Easy'];
      for (let n = 0; n < nearest.length && !candidates.length; n++) {
        const other = poolMap.get(buildPoolKey(slot, nearest[n])) ?? [];
        candidates = other.filter(q => !used.has(q.id) && !recentIds.has(q.id));
        if (!candidates.length) candidates = other.filter(q => !used.has(q.id));
      }
    }
    // Fallback: try the broader pool (ignoring subTopicKey)
    if (!candidates.length && slot.subTopicKey) {
      const fbKey = `${slot.topicId}__${difficulty}`;
      pool = fallbackPool.get(fbKey) ?? [];
      candidates = pool.filter(q => !used.has(q.id) && !recentIds.has(q.id));
      if (!candidates.length) candidates = pool.filter(q => !used.has(q.id));
    }
    if (!candidates.length) candidates = pool;
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  const easy:   QRow[] = [];
  const medium: QRow[] = [];
  const hard:   QRow[] = [];
  const used = new Set<string>();

  // Fill from blueprint slots
  for (const slot of blueprint) {
    const diffs: Array<[string, number]> = [
      ['Easy', slot.easy], ['Medium', slot.medium], ['Hard', slot.hard],
    ];
    for (const [diff, count] of diffs) {
      for (let i = 0; i < count; i++) {
        const q = pickOne(slot, diff, used);
        if (!q) continue;
        used.add(q.id);
        if (diff === 'Easy')   easy.push(q);
        else if (diff === 'Medium') medium.push(q);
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
      stepByStep: safeParseSteps(q.stepByStep),
    })),
    timeLimitMs:    cfg.timeLimitMs,
    totalQuestions: ordered.length,
  };
}

// ── Topic distribution for quick/half/full ────────────────────────────────────

function buildTopicDistribution(
  type: 'quick' | 'half' | 'full',
  topicIds: string[],
  weakestIds: string[],
): Map<string, number> {
  const dist = new Map<string, number>();
  const n = topicIds.length;

  if (type === 'full') {
    topicIds.forEach((id) => dist.set(id, 3));
    const extras = weakestIds.filter((id) => topicIds.includes(id)).slice(0, 2);
    const toBoost = extras.length >= 2 ? extras : [...extras, ...topicIds.slice(0, 2 - extras.length)];
    toBoost.slice(0, 2).forEach((id) => dist.set(id, 4));
  } else if (type === 'half') {
    const base = Math.floor(30 / n);
    const remainder = 30 - base * n;
    topicIds.forEach((id) => dist.set(id, base));
    const boostIds = [...weakestIds.filter((id) => topicIds.includes(id)), ...topicIds]
      .filter((id, idx, arr) => arr.indexOf(id) === idx)
      .slice(0, remainder);
    boostIds.forEach((id) => dist.set(id, (dist.get(id) ?? 0) + 1));
  } else {
    // quick: 15 topics get 1 Q, drop strongest
    topicIds.forEach((id) => dist.set(id, 1));
  }

  return dist;
}

// ── Main Generator ────────────────────────────────────────────────────────────

export async function generateMockPaper(
  studentId: string,
  type: TestType,
  requestedTopicIds?: string[],
  year?: PYQYear,
  grade: number = 4,
) {
  // Delegate to specialised generators
  if (type === 'pyq' && year) return generatePYQPaper(year, grade);
  if (type === 'ipm')        return generateBlueprintPaper(studentId, grade, TEST_CONFIG.ipm);

  const cfg = TEST_CONFIG[type as 'quick' | 'half' | 'full'];

  // Keyed grades (2-3, 5-9) are a single DB pool subdivided by subTopicKey. The
  // chapter-based distribution below assumes many DB topic IDs, so for these
  // grades it collapses to a 1-question paper. Route quick/half/full through the
  // same subtopic blueprint as the IPM paper, scaled to this test's size.
  if (grade !== 4) return generateBlueprintPaper(studentId, grade, cfg);

  const equalSurfacing = isEqualSurfacingEnabled();
  const topicIds = requestedTopicIds?.length ? requestedTopicIds : ALL_TOPIC_IDS;

  // Student progress for weak/strong ordering
  const progress = await prisma.progress.findMany({ where: { studentId } });
  const accuracyMap = new Map<string, number>();
  progress.forEach((p) => {
    accuracyMap.set(p.topicId, p.attempted > 0 ? p.correct / p.attempted : 0);
  });

  const weakestIds  = [...topicIds].sort((a, b) => (accuracyMap.get(a) ?? 0) - (accuracyMap.get(b) ?? 0));
  const strongestIds = [...topicIds].sort((a, b) => (accuracyMap.get(b) ?? 0) - (accuracyMap.get(a) ?? 0));

  let activeTopicIds = topicIds;
  if (type === 'quick' && topicIds.length > 15) {
    activeTopicIds = topicIds.filter((id) => id !== strongestIds[0]);
  }

  // Avoid recent test questions
  const recentTests = await prisma.mockTest.findMany({
    where: { studentId, status: 'completed' },
    orderBy: { completedAt: 'desc' },
    take: 3,
    select: { responses: { select: { questionId: true } } },
  });
  const recentIds = new Set(recentTests.flatMap((t) => t.responses.map((r) => r.questionId)));

  const allQuestions = await prisma.question.findMany({
    where: {
      topicId: { in: activeTopicIds },
      ...mockSourceWhere(),
      ...USABLE_QUESTION_FILTER,
    },
    select: QUESTION_SELECT,
  });

  type QRow = typeof allQuestions[number];

  const poolMap = new Map<string, QRow[]>();
  for (const q of allQuestions) {
    const key = `${q.topicId}__${q.difficulty}`;
    if (!poolMap.has(key)) poolMap.set(key, []);
    poolMap.get(key)!.push(q);
  }

  function pickQuestion(topicId: string, difficulty: string, used: Set<string>): QRow | null {
    const key  = `${topicId}__${difficulty}`;
    const pool = poolMap.get(key) ?? [];
    let candidates = pool.filter((q) => !used.has(q.id) && !recentIds.has(q.id) && (equalSurfacing || q.source === 'hand_crafted'));
    if (!candidates.length) candidates = pool.filter((q) => !used.has(q.id) && !recentIds.has(q.id));
    if (!candidates.length) candidates = pool.filter((q) => !used.has(q.id));
    if (!candidates.length) candidates = pool;
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  const topicDist = buildTopicDistribution(type as 'quick' | 'half' | 'full', activeTopicIds, weakestIds);
  const diffOrder = ['Easy', 'Medium', 'Hard'] as const;
  const diffTargets = { Easy: cfg.easy, Medium: cfg.medium, Hard: cfg.hard };
  const diffCounts  = { Easy: 0, Medium: 0, Hard: 0 };

  const easy:   QRow[] = [];
  const medium: QRow[] = [];
  const hard:   QRow[] = [];
  const usedIds = new Set<string>();

  for (const [topicId, qCount] of Array.from(topicDist.entries())) {
    for (let i = 0; i < qCount; i++) {
      let picked: QRow | null = null;
      for (const diff of diffOrder) {
        if (diffCounts[diff] < diffTargets[diff]) {
          picked = pickQuestion(topicId, diff, usedIds);
          if (picked) { diffCounts[diff]++; break; }
        }
      }
      if (!picked) {
        for (const diff of diffOrder) {
          picked = pickQuestion(topicId, diff, usedIds);
          if (picked) { diffCounts[diff]++; break; }
        }
      }
      if (picked) {
        usedIds.add(picked.id);
        if (picked.difficulty === 'Easy')   easy.push(picked);
        else if (picked.difficulty === 'Medium') medium.push(picked);
        else hard.push(picked);
      }
    }
  }

  const ordered = [...shuffle(easy), ...shuffle(medium), ...shuffle(hard)].slice(0, cfg.totalQuestions);

  if (ordered.length < cfg.totalQuestions) {
    console.warn(`[mockTest] ${type} paper generated ${ordered.length}/${cfg.totalQuestions} questions — insufficient pool`);
  }

  return {
    questions: ordered.map((q) => ({ ...q, stepByStep: safeParseSteps(q.stepByStep) })),
    timeLimitMs:    cfg.timeLimitMs,
    totalQuestions: ordered.length,
  };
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

export { ALL_TOPIC_IDS };
